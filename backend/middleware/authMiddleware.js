// Các middleware phục vụ xác thực người dùng bằng JSON Web Token (JWT) và phân quyền quản trị viên
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

// Middleware bắt buộc đăng nhập: kiểm tra tính hợp lệ của JWT trong header Authorization
// và xác minh lại trạng thái tài khoản trực tiếp từ cơ sở dữ liệu
const verifyToken = async (req, res, next) => {
  // Lấy giá trị header Authorization do client gửi lên (định dạng chuẩn: "Bearer <token>")
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // Từ chối truy cập nếu thiếu header hoặc không đúng tiền tố "Bearer "
    return res.status(401).json({ message: 'Vui long dang nhap de thuc hien thao tac nay' });
  }

  // Tách chuỗi để lấy riêng phần mã JWT nằm sau khoảng trắng đầu tiên
  const token = authHeader.split(' ')[1];

  try {
    // Xác thực chữ ký và hạn sử dụng của token bằng khóa bí mật JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.maNguoiDung;

    // Truy vấn lại bảng NguoiDung để đảm bảo tài khoản vẫn tồn tại và cập nhật vai trò/trạng thái mới nhất
    const result = await query(
      'SELECT manguoidung, hoten, email, vaitro, trangthai, avatar_url FROM NguoiDung WHERE manguoidung = $1',
      [userId]
    );

    // Nếu không tìm thấy bản ghi tương ứng (tài khoản đã bị xóa) thì trả về lỗi 401
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Nguoi dung khong ton tai hoac phien lam viec da het han' });
    }

    const user = result.rows[0];

    // Chặn ngay lập tức nếu tài khoản đã bị quản trị viên khóa (Banned), kể cả khi token vẫn còn hạn
    if (user.trangthai === 'Banned') {
      return res.status(403).json({ message: 'Tai khoan cua ban da bi khoa' });
    }

    // Gắn thông tin người dùng đã chuẩn hóa tên thuộc tính (camelCase) vào req.user
    // để các middleware và controller phía sau sử dụng mà không cần truy vấn lại
    req.user = {
      maNguoiDung: user.manguoidung,
      hoTen: user.hoten,
      email: user.email,
      vaiTro: user.vaitro,
      trangThai: user.trangthai,
      avatarUrl: user.avatar_url,
    };

    // Cho phép request đi tiếp sang middleware hoặc controller kế tiếp
    next();
  } catch (err) {
    // Bắt mọi lỗi từ jwt.verify (token hết hạn, sai chữ ký, định dạng hỏng) hoặc lỗi truy vấn
    return res.status(401).json({ message: 'Phien dang nhap khong hop le hoac da het han' });
  }
};

// Middleware xác thực tùy chọn: dùng cho các API công khai (như xem địa điểm, khách sạn, nhận diện AI)
// Nếu người dùng đã đăng nhập hợp lệ thì gắn req.user để cá nhân hóa (wishlist, lưu lịch sử);
// nếu chưa đăng nhập hoặc token lỗi thì gán req.user = null và vẫn cho phép đi tiếp bình thường
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  // Không có token -> coi như khách vãng lai (guest) và chuyển thẳng sang bước tiếp theo
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.split(' ')[1];

  try {
    // Thử giải mã token và đối chiếu với thông tin người dùng trong CSDL
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.maNguoiDung;

    const result = await query(
      'SELECT manguoidung, hoten, email, vaitro, trangthai, avatar_url FROM NguoiDung WHERE manguoidung = $1',
      [userId]
    );

    // Chỉ công nhận danh tính người dùng khi tài khoản còn tồn tại và không ở trạng thái bị khóa
    if (result.rows.length > 0 && result.rows[0].trangthai !== 'Banned') {
      const user = result.rows[0];
      req.user = {
        maNguoiDung: user.manguoidung,
        hoTen: user.hoten,
        email: user.email,
        vaiTro: user.vaitro,
        trangThai: user.trangthai,
        avatarUrl: user.avatar_url,
      };
    } else {
      // Tài khoản không tồn tại hoặc đã bị khóa -> hạ về quyền khách vãng lai
      req.user = null;
    }
  } catch {
    // Token hết hạn hoặc không hợp lệ -> bỏ qua lỗi, coi như chưa đăng nhập
    req.user = null;
  }

  // Luôn cho phép request tiếp tục tới controller xử lý
  next();
};

// Middleware kiểm tra quyền quản trị viên (Admin), luôn được đặt sau verifyToken
const requireAdmin = (req, res, next) => {
  // Chặn và trả về mã 403 Forbidden nếu chưa xác thực hoặc vai trò không phải là 'Admin'
  if (!req.user || req.user.vaiTro !== 'Admin') {
    return res.status(403).json({ message: 'Ban khong co quyen thuc hien thao tac nay' });
  }
  // Đủ quyền quản trị -> cho phép thực hiện thao tác tiếp theo
  next();
};

// Xuất các middleware để gắn vào từng tuyến đường (route) tương ứng
module.exports = {
  verifyToken,
  optionalAuth,
  requireAdmin,
};

