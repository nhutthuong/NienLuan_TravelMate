// Tiện ích ánh xạ, hiển thị và tự động gợi ý biểu tượng (icon) cho các hoạt động tham quan
import React from 'react';
import {
  Sparkles,
  Zap,
  Mountain,
  Waves,
  Trees,
  Eye,
  Compass,
  Camera,
  Landmark,
  Anchor,
  Utensils,
  Footprints,
  Sun,
  Bike,
  ShieldCheck,
  Flame,
} from 'lucide-react';

// Danh sách cấu hình tất cả các biểu tượng hoạt động được hỗ trợ kèm nhãn tiếng Việt và lớp màu hiển thị
export const ACTIVITY_ICON_OPTIONS = [
  { key: 'sparkles', label: 'Nổi bật', Component: Sparkles, colorClass: 'text-amber-500' },
  { key: 'zap', label: 'Cảm giác mạnh', Component: Zap, colorClass: 'text-orange-500' },
  { key: 'mountain', label: 'Núi & Thung lũng', Component: Mountain, colorClass: 'text-emerald-600' },
  { key: 'waves', label: 'Thác / Biển / Nước', Component: Waves, colorClass: 'text-sky-600' },
  { key: 'trees', label: 'Rừng & Thiên nhiên', Component: Trees, colorClass: 'text-green-600' },
  { key: 'eye', label: 'Ngắm toàn cảnh', Component: Eye, colorClass: 'text-indigo-600' },
  { key: 'compass', label: 'Khám phá', Component: Compass, colorClass: 'text-teal-600' },
  { key: 'camera', label: 'Chụp ảnh / Check-in', Component: Camera, colorClass: 'text-purple-600' },
  { key: 'landmark', label: 'Di sản / Kiến trúc', Component: Landmark, colorClass: 'text-yellow-700' },
  { key: 'anchor', label: 'Thuyền / Sông nước', Component: Anchor, colorClass: 'text-blue-600' },
  { key: 'utensils', label: 'Ẩm thực / Đặc sản', Component: Utensils, colorClass: 'text-rose-600' },
  { key: 'footprints', label: 'Đi bộ / Trekking', Component: Footprints, colorClass: 'text-amber-600' },
  { key: 'sun', label: 'Bình minh / Hoàng hôn', Component: Sun, colorClass: 'text-amber-500' },
  { key: 'bike', label: 'Đạp xe / Dạo phố', Component: Bike, colorClass: 'text-lime-600' },
  { key: 'shield', label: 'An toàn / Kiểm soát', Component: ShieldCheck, colorClass: 'text-cyan-600' },
  { key: 'flame', label: 'Cắm trại / Lễ hội', Component: Flame, colorClass: 'text-red-500' },
];

// Chuyển mảng cấu hình thành bảng tra cứu theo khóa (key) để tìm kiếm O(1)
const ICON_MAP = ACTIVITY_ICON_OPTIONS.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});

// Lấy thông tin biểu tượng theo tên khóa; nếu không khớp thì dùng biểu tượng mặc định 'sparkles'
export const getActivityIconMeta = (iconName) => {
  const key = typeof iconName === 'string' ? iconName.trim().toLowerCase() : 'sparkles';
  return ICON_MAP[key] || ICON_MAP.sparkles;
};

// Render trực tiếp component biểu tượng Lucide với kích thước tùy chỉnh và màu sắc tương ứng
export const renderActivityIcon = (iconName, className = 'w-4 h-4') => {
  const meta = getActivityIconMeta(iconName);
  const IconComponent = meta.Component;
  return <IconComponent className={`${className} ${meta.colorClass} shrink-0`} />;
};

// Bộ quy tắc từ khóa sắp theo thứ tự ưu tiên để tự động đề xuất biểu tượng phù hợp từ mô tả hoạt động
const KEYWORD_RULES = [
  {
    key: 'shield',
    keywords: ['an toàn', 'phanh', 'kiểm soát', 'bảo hộ', 'bảo vệ', 'hướng dẫn viên'],
  },
  {
    key: 'zap',
    keywords: ['tàu lượn', 'alpine', 'coaster', 'máng trượt', 'tốc độ', 'mạo hiểm', 'cảm giác mạnh', 'zipline', 'trượt cát', 'atv', 'địa hình', 'kịch tính', 'phấn khích'],
  },
  {
    key: 'anchor',
    keywords: ['thuyền', 'xuồng', 'kayak', 'ca nô', 'du thuyền', 'đò', 'chèo'],
  },
  {
    key: 'waves',
    keywords: ['thác', 'biển', 'bơi', 'lặn', 'san hô', 'sóng', 'suối', 'hồ', 'sông', 'tắm'],
  },
  {
    key: 'camera',
    keywords: ['chụp ảnh', 'check-in', 'checkin', 'sống ảo', 'chụp hình', 'lưu niệm'],
  },
  {
    key: 'utensils',
    keywords: ['ẩm thực', 'ăn ', 'uống', 'đặc sản', 'hải sản', 'cà phê', 'nhà hàng', 'hủ tiếu', 'thưởng thức'],
  },
  {
    key: 'landmark',
    keywords: ['chùa', 'đền', 'nhà cổ', 'kiến trúc', 'di sản', 'bảo tàng', 'chiêm bái', 'cầu an', 'lịch sử', 'hội quán', 'cố đô', 'tháp', 'lăng'],
  },
  {
    key: 'bike',
    keywords: ['đạp xe', 'xe đạp', 'dạo phố', 'xích lô'],
  },
  {
    key: 'sun',
    keywords: ['bình minh', 'hoàng hôn', 'mặt trời', 'săn mây'],
  },
  {
    key: 'eye',
    keywords: ['ngắm', 'toàn cảnh', 'chiêm ngưỡng', 'tầm nhìn', 'cáp treo', 'đường ray', 'vãn cảnh'],
  },
  {
    key: 'footprints',
    keywords: ['trekking', 'đi bộ', 'dạo bộ', 'leo bộ', 'tản bộ'],
  },
  {
    key: 'mountain',
    keywords: ['núi', 'đỉnh', 'thung lũng', 'đồi', 'cao nguyên', 'hang động', 'vách đá', 'leo núi'],
  },
  {
    key: 'trees',
    keywords: ['rừng', 'vườn', 'cây', 'sinh thái', 'thiên nhiên', 'hoa', 'công viên'],
  },
  {
    key: 'flame',
    keywords: ['cắm trại', 'lửa trại', 'bbq', 'nướng', 'lễ hội', 'đèn lồng'],
  },
  {
    key: 'compass',
    keywords: ['khám phá', 'phiêu lưu', 'trải nghiệm', 'tham quan', 'hành trình', 'tìm hiểu'],
  },
];

// Phân tích tên hoặc mô tả hoạt động và trả về khóa biểu tượng phù hợp nhất
export const suggestActivityIcon = (text) => {
  if (!text || typeof text !== 'string') return 'sparkles';
  const normalized = text.trim().toLowerCase();
  if (!normalized) return 'sparkles';

  // Duyệt lần lượt theo thứ tự ưu tiên; trả về ngay quy tắc đầu tiên có từ khóa khớp
  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.key;
    }
  }
  return 'sparkles';
};
