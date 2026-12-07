// Dịch vụ xác thực tài khoản người dùng bằng Google OAuth2 (hỗ trợ cả ID Token và Access Token)
const { OAuth2Client } = require('google-auth-library');

// Khởi tạo đối tượng OAuth2Client gắn với GOOGLE_CLIENT_ID của ứng dụng
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * Xác minh token Google gửi từ phía client và trích xuất thông tin hồ sơ cơ bản.
 * Hỗ trợ hai định dạng token phổ biến: JWT ID Token (3 phần) và OAuth2 access_token.
 * @param {string} token - Chuỗi token nhận được sau khi người dùng đăng nhập Google
 * @returns {Promise<{googleId: string, email: string, name: string, picture: string|null}>}
 */
const verifyGoogleToken = async (token) => {
  // Từ chối ngay nếu client không gửi kèm token
  if (!token) {
    throw new Error('Google token khong duoc de trong');
  }

  // Đọc GOOGLE_CLIENT_ID từ biến môi trường để đối chiếu audience khi xác minh ID Token
  const clientId = process.env.GOOGLE_CLIENT_ID;

  // Trường hợp 1: Token là ID Token dạng JWT (gồm đúng 3 phần header.payload.signature ngăn cách bởi dấu chấm)
  if (token.split('.').length === 3) {
    // Bắt buộc phải có GOOGLE_CLIENT_ID để đảm bảo token được cấp cho đúng ứng dụng này
    if (!clientId) {
      throw new Error('GOOGLE_CLIENT_ID chua duoc thiet lap trong bien moi truong');
    }

    // Gọi thư viện chính thức của Google để kiểm tra chữ ký số, hạn sử dụng và trường audience
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: clientId,
    });

    // Lấy nội dung payload đã giải mã từ ticket hợp lệ
    const payload = ticket.getPayload();
    if (!payload) {
      throw new Error('Xac minh token Google khong hop le');
    }

    // Chỉ chấp nhận tài khoản có địa chỉ email đã được Google xác minh để tránh giả mạo email
    if (!payload.email_verified) {
      throw new Error('Email Google chua duoc xac minh boi he thong Google');
    }

    // Chuẩn hóa thông tin người dùng; nếu thiếu tên hiển thị thì lấy phần trước dấu '@' của email làm mặc định
    return {
      googleId: payload.sub,
      email: payload.email,
      name: payload.name || payload.email.split('@')[0],
      picture: payload.picture || null,
    };
  }

  // Trường hợp 2: Token là OAuth2 access_token -> gọi trực tiếp endpoint userinfo của Google để xác thực và lấy hồ sơ
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });

  // Nếu máy chủ Google trả về mã trạng thái lỗi (401, 403, ...) tức access_token không hợp lệ hoặc đã hết hạn
  if (!response.ok) {
    throw new Error('Khong the xac thuc access token voi may chu Google');
  }

  // Đọc dữ liệu JSON hồ sơ người dùng và đảm bảo có trường email bắt buộc
  const payload = await response.json();
  if (!payload || !payload.email) {
    throw new Error('Thong tin nguoi dung tu Google khong hop le');
  }

  // Trả về cấu trúc thông tin người dùng đồng nhất với nhánh ID Token
  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || null,
  };
};

// Xuất hàm xác minh token Google để sử dụng trong luồng đăng nhập
module.exports = {
  verifyGoogleToken,
};
