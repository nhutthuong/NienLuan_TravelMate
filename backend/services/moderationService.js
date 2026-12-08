// Dịch vụ kiểm duyệt bình luận tự động 2 lớp:
// - Lớp 1: Bộ lọc luật nhanh cục bộ (chặn link quảng cáo, spam SĐT, từ ngữ thô tục rõ ràng, chuỗi ký tự lặp)
// - Lớp 2: Kiểm duyệt ngữ nghĩa tiếng Việt bằng Gemini API (có cơ chế fallback an toàn nếu mất mạng/hết quota)
const axios = require('axios');

// Danh sách mô hình Gemini ưu tiên thử lần lượt (ưu tiên mô hình cấu hình trong .env nếu có)
const getGeminiModels = () => {
  const configured = (process.env.GEMINI_MODEL || '').trim();
  const defaults = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  if (!configured) return defaults;
  return [configured, ...defaults.filter((m) => m !== configured)];
};

// Chuẩn hóa văn bản về chữ thường và loại bỏ dấu tiếng Việt để so khớp từ khóa chính xác
const normalizeVietnamese = (str = '') => {
  return String(str)
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

// Danh sách cụm từ thô tục/chửi thề rõ ràng (dạng không dấu) dùng cho lớp lọc nhanh
const PROFANITY_PATTERNS = [
  /\b(d[iu]t\s*m[ea]|dmm|dm|dcm|dkm|vkl|vcl|vl|cc|clm|clmm)\b/i,
  /\b(con\s*cac|cai\s*lon|mat\s*lon|mat\s*cac|nhu\s*lon|nhu\s*cac|nhu\s*cc)\b/i,
  /\b(cho\s*chet|do\s*cho|thang\s*cho|con\s*cho|do\s*ngu|ngu\s*nhu\s*bo)\b/i,
  /\b(fuck|fucking|shit|bitch|asshole|motherfucker)\b/i,
];

// Mẫu phát hiện đường dẫn quảng cáo, mạng xã hội hoặc trang thương mại điện tử
const AD_LINK_REGEX = /(https?:\/\/|www\.|t\.me\/|zalo\.me|fb\.com|facebook\.com|tiktok\.com|bit\.ly|tinyurl\.com|\.(com|vn|net|org|xyz|top|vip|club)\b)/i;

// Mẫu phát hiện số điện thoại Việt Nam (9-11 chữ số, kể cả có dấu chấm/gạch ngang/khoảng trắng)
const PHONE_REGEX = /(?:\+84|0)(?:[\s.\-]*\d){8,10}\b/;

// Từ khóa quảng cáo, cá độ, vay tiền, lôi kéo giao dịch ngoài luồng
const SPAM_AD_KEYWORDS = [
  'vay tien',
  'vay nhanh',
  'cho vay',
  'ca do',
  'nha cai',
  'tai xiu',
  'no hu',
  'slot game',
  'tuyen ctv',
  'viec nhe luong cao',
  'kiem tien online',
  'inbox zalo',
  'ib zalo',
  'ket ban zalo',
  'lien he zalo',
  'ban sim',
  'hack like',
  'tang follow',
];

/**
 * Lớp 1: Kiểm tra nhanh cục bộ theo luật (0ms, không phụ thuộc mạng).
 * @param {string} rawText - Nội dung bình luận gốc của người dùng
 * @returns {{flagged: boolean, category: string, reason: string|null}}
 */
const checkByRules = (rawText) => {
  const text = String(rawText || '').trim();
  if (!text) {
    return { flagged: false, category: 'clean', reason: null };
  }

  const normalized = normalizeVietnamese(text);

  // 1. Phát hiện đường dẫn liên kết quảng cáo
  if (AD_LINK_REGEX.test(text)) {
    return {
      flagged: true,
      category: 'advertising',
      reason: 'Bình luận chứa đường dẫn hoặc nội dung quảng cáo',
    };
  }

  // 2. Phát hiện từ khóa spam/cá độ/lôi kéo giao dịch
  for (const kw of SPAM_AD_KEYWORDS) {
    if (normalized.includes(kw)) {
      return {
        flagged: true,
        category: 'spam',
        reason: 'Bình luận có dấu hiệu spam hoặc quảng cáo không liên quan',
      };
    }
  }

  // 3. Phát hiện kèm số điện thoại và lời kêu gọi liên hệ (quảng cáo bán hàng)
  if (PHONE_REGEX.test(text) && /(zalo|ib|inbox|lien he|goi ngay|hotline|call|sdt|mua|ban|cho thue)/i.test(normalized)) {
    return {
      flagged: true,
      category: 'advertising',
      reason: 'Bình luận chứa số điện thoại quảng cáo hoặc chào mời dịch vụ',
    };
  }

  // 4. Phát hiện ngôn từ thô tục, chửi thề rõ ràng
  for (const regex of PROFANITY_PATTERNS) {
    if (regex.test(normalized)) {
      return {
        flagged: true,
        category: 'profanity',
        reason: 'Bình luận chứa ngôn từ thô tục hoặc thiếu lịch sự',
      };
    }
  }

  // 5. Phát hiện spam ký tự lặp vô nghĩa (ví dụ "aaaaaaaaa", "!!!!!!!!", "11111111")
  if (/(.)\1{7,}/u.test(text)) {
    return {
      flagged: true,
      category: 'spam',
      reason: 'Bình luận chứa chuỗi ký tự lặp lại bất thường (dạng spam)',
    };
  }

  return { flagged: false, category: 'clean', reason: null };
};

/**
 * Tách và phân tích JSON an toàn từ văn bản phản hồi của Gemini (phòng trường hợp bọc markdown ```json).
 */
const parseGeminiJson = (rawOutput) => {
  if (!rawOutput || typeof rawOutput !== 'string') return null;
  const cleaned = rawOutput
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    try {
      return JSON.parse(jsonMatch[0]);
    } catch {
      return null;
    }
  }
};

/**
 * Lớp 2: Gọi Gemini API để kiểm duyệt ngữ nghĩa tiếng Việt (chửi khéo, teencode, spam tinh vi).
 * Luôn bắt lỗi an toàn để không bao giờ làm gián đoạn luồng gửi đánh giá.
 */
const checkByGemini = async (rawText, { targetType = 'service', targetName = '' } = {}) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return null;
  }

  const targetLabel = targetType === 'hotel' ? 'khách sạn/resort' : 'điểm tham quan/check-in';
  const prompt = [
    'Bạn là hệ thống kiểm duyệt bình luận tự động cho website du lịch TravelMate (Việt Nam).',
    `Hãy đánh giá bình luận của người dùng về ${targetLabel}${targetName ? ` "${targetName}"` : ''}.`,
    'Chỉ gắn cờ vi phạm (flagged = true) khi bình luận thuộc một trong các trường hợp sau:',
    '1. Chửi thề, ngôn từ thô tục, xúc phạm nặng nề, công kích cá nhân, thù ghét (kể cả viết tắt, không dấu, teencode).',
    '2. Spam, quảng cáo, chào mời mua bán, vay tiền, cá độ, kéo nhóm hoặc ký tự vô nghĩa không liên quan du lịch.',
    '3. Nội dung đồi trụy, bạo lực, vi phạm pháp luật.',
    'QUAN TRỌNG: KHÔNG gắn cờ (flagged = false) đối với các bình luận chê bai, phàn nàn hoặc góp ý tiêu cực nhưng lịch sự về chất lượng phòng, giá cả, dịch vụ hay trải nghiệm du lịch.',
    'Trả về DUY NHẤT một đối tượng JSON theo đúng cấu trúc:',
    '{"flagged": boolean, "category": "clean"|"spam"|"profanity"|"toxic"|"advertising", "reason": "một câu ngắn gọn bằng tiếng Việt giải thích lý do nếu flagged=true, hoặc chuỗi rỗng nếu flagged=false"}',
    `Nội dung bình luận: ${JSON.stringify(rawText)}`,
  ].join('\n');

  const models = getGeminiModels();
  let lastError = null;

  for (const modelName of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const response = await axios.post(
        endpoint,
        {
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 200,
            responseMimeType: 'application/json',
          },
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 8000,
        }
      );

      const candidateText =
        response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = parseGeminiJson(candidateText);

      if (parsed && typeof parsed.flagged === 'boolean') {
        return {
          flagged: parsed.flagged,
          category: parsed.category || (parsed.flagged ? 'toxic' : 'clean'),
          reason: parsed.flagged
            ? (parsed.reason && String(parsed.reason).trim()) ||
              'Nội dung bình luận có dấu hiệu không phù hợp và cần quản trị viên xem xét'
            : null,
          model: modelName,
        };
      }
    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      // Nếu mô hình không tồn tại (404) thì thử sang mô hình dự phòng kế tiếp; các lỗi khác dừng sớm
      if (status === 404) {
        continue;
      }
      break;
    }
  }

  if (lastError) {
    console.warn(
      'Khong the goi Gemini AI kiem duyet binh luan, dung ket qua bo loc cuc bo:',
      lastError.response?.data?.error?.message || lastError.message
    );
  }
  return null;
};

/**
 * Hàm kiểm duyệt tổng hợp 2 lớp cho bình luận người dùng trước khi lưu vào PostgreSQL.
 * @param {string} commentText - Nội dung bình luận
 * @param {{targetType?: string, targetName?: string}} [context] - Ngữ cảnh đối tượng được đánh giá
 * @returns {Promise<{status: 'Approved'|'Flagged', flagged: boolean, category: string, reason: string|null, source: string}>}
 */
const moderateComment = async (commentText, context = {}) => {
  const trimmed = String(commentText || '').trim();
  if (!trimmed) {
    return {
      status: 'Approved',
      flagged: false,
      category: 'clean',
      reason: null,
      source: 'none',
    };
  }

  // Bước 1: Kiểm tra nhanh bằng bộ lọc luật cục bộ để chặn ngay các trường hợp spam/tục tĩu rõ ràng
  const ruleResult = checkByRules(trimmed);
  if (ruleResult.flagged) {
    return {
      status: 'Flagged',
      flagged: true,
      category: ruleResult.category,
      reason: ruleResult.reason,
      source: 'rule',
    };
  }

  // Bước 2: Gọi Gemini AI kiểm duyệt ngữ nghĩa sâu hơn (nếu có GEMINI_API_KEY)
  const aiResult = await checkByGemini(trimmed, context);
  if (aiResult) {
    return {
      status: aiResult.flagged ? 'Flagged' : 'Approved',
      flagged: aiResult.flagged,
      category: aiResult.category,
      reason: aiResult.reason,
      source: 'gemini',
    };
  }

  // Bước 3: Fallback an toàn khi không có API key hoặc mất kết nối -> giữ kết quả sạch từ Lớp 1
  return {
    status: 'Approved',
    flagged: false,
    category: 'clean',
    reason: null,
    source: 'fallback',
  };
};

module.exports = {
  moderateComment,
  checkByRules,
};
