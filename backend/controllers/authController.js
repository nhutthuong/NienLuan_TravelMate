// Controller xác thực và quản lý tài khoản người dùng:
// đăng ký, đăng nhập cục bộ, đăng nhập bằng Google OAuth, xem/cập nhật hồ sơ,
// quản lý sở thích, đổi mật khẩu và tải lên ảnh đại diện.
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const googleAuthService = require('../services/googleAuthService');
// Các tiện ích xóa file ảnh đại diện cũ và quét dọn ảnh đại diện rác không còn sử dụng
const { deleteAvatarFile, cleanupUnusedAvatars } = require('../utils/avatarStorage');

// Tạo chuỗi JWT chứa mã người dùng và vai trò để xác thực cho các phiên gọi API tiếp theo
const generateToken = (user) => {
  return jwt.sign(
    {
      // Hỗ trợ cả tên cột chữ thường từ PostgreSQL và dạng camelCase
      maNguoiDung: user.manguoidung || user.maNguoiDung,
      vaiTro: user.vaitro || user.vaiTro,
    },
    // Khóa bí mật dùng để ký token, đọc từ biến môi trường
    process.env.JWT_SECRET,
    // Thời hạn hiệu lực của token (mặc định là 7 ngày nếu không cấu hình)
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// Đăng ký tài khoản mới bằng email và mật khẩu (phương thức cục bộ)
const register = async (req, res) => {
  try {
    // Lấy thông tin đăng ký và danh sách sở thích (nếu có) từ request body
    const { hoTen, email, matKhau, maLoaiHinhList } = req.body;

    // Kiểm tra họ tên bắt buộc và không chỉ gồm khoảng trắng
    if (!hoTen || !hoTen.trim()) {
      return res.status(400).json({ message: 'Ho ten khong duoc de trong' });
    }

    // Kiểm tra email không được để trống
    if (!email || !email.trim()) {
      return res.status(400).json({ message: 'Email khong duoc de trong' });
    }

    // Kiểm tra định dạng email hợp lệ bằng biểu thức chính quy cơ bản
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ message: 'Dinh dang email khong hop le' });
    }

    // Yêu cầu mật khẩu có độ dài tối thiểu 6 ký tự
    if (!matKhau || matKhau.length < 6) {
      return res.status(400).json({ message: 'Mat khau phai co it nhat 6 ky tu' });
    }

    // Kiểm tra email đã tồn tại trong cơ sở dữ liệu chưa để tránh trùng lặp tài khoản
    const existingUser = await userModel.findByEmail(email.trim());
    if (existingUser) {
      return res.status(409).json({ message: 'Email da duoc su dung tren he thong' });
    }

    // Băm mật khẩu bằng bcrypt với độ khó (salt rounds) là 10 trước khi lưu DB
    const matKhauHash = await bcrypt.hash(matKhau, 10);

    // Tạo bản ghi người dùng mới cùng danh sách mã loại hình sở thích (nếu hợp lệ dạng mảng)
    const newUser = await userModel.createLocal(
      {
        hoTen: hoTen.trim(),
        email: email.trim(),
        matKhauHash,
      },
      Array.isArray(maLoaiHinhList) ? maLoaiHinhList : []
    );

    // Cấp phát JWT token ngay sau khi đăng ký thành công để người dùng đăng nhập luôn
    const token = generateToken(newUser);
    // Lấy lại danh sách sở thích đã lưu để trả về đồng nhất cho phía frontend
    const prefs = await userModel.getPreferences(newUser.manguoidung);

    return res.status(201).json({
      token,
      user: {
        maNguoiDung: newUser.manguoidung,
        hoTen: newUser.hoten,
        email: newUser.email,
        avatarUrl: newUser.avatar_url,
        vaiTro: newUser.vaitro,
        phuongThucXacThuc: newUser.phuongthucxacthuc,
        soThich: prefs.map((p) => p.maloaihinh),
      },
    });
  } catch (err) {
    // Bắt lỗi bất ngờ trong quá trình đăng ký
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Đăng nhập bằng email và mật khẩu cục bộ
const login = async (req, res) => {
  try {
    const { email, matKhau } = req.body;

    // Kiểm tra người dùng đã nhập đủ cả email và mật khẩu hay chưa
    if (!email || !matKhau) {
      return res.status(400).json({ message: 'Vui long nhap day du email va mat khau' });
    }

    // Tìm tài khoản tương ứng theo email đã cắt khoảng trắng hai đầu
    const user = await userModel.findByEmail(email.trim());
    if (!user) {
      return res.status(401).json({ message: 'Email hoac mat khau khong dung' });
    }

    // Nếu tài khoản chưa có mật khẩu băm nghĩa là tài khoản chỉ tạo bằng Google OAuth
    if (!user.matkhau_hash) {
      return res.status(400).json({
        message: 'Tai khoan nay dang nhap bang Google. Vui long chon Dang nhap voi Google.',
      });
    }

    // So sánh mật khẩu người dùng nhập với chuỗi băm đã lưu trong cơ sở dữ liệu
    const isMatch = await bcrypt.compare(matKhau, user.matkhau_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email hoac mat khau khong dung' });
    }

    // Chặn đăng nhập nếu tài khoản đã bị quản trị viên khóa
    if (user.trangthai === 'Banned') {
      return res.status(403).json({ message: 'Tai khoan cua ban da bi khoa' });
    }

    // Tạo JWT token mới và truy vấn danh sách sở thích của người dùng
    const token = generateToken(user);
    const prefs = await userModel.getPreferences(user.manguoidung);

    return res.status(200).json({
      token,
      user: {
        maNguoiDung: user.manguoidung,
        hoTen: user.hoten,
        email: user.email,
        avatarUrl: user.avatar_url,
        vaiTro: user.vaitro,
        phuongThucXacThuc: user.phuongthucxacthuc,
        soThich: prefs.map((p) => p.maloaihinh),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Đăng nhập hoặc tự động đăng ký / liên kết tài khoản thông qua Google OAuth
const googleAuth = async (req, res) => {
  try {
    // Chấp nhận token Google gửi lên dưới một trong ba khóa phổ biến từ client
    const googleToken = req.body.credential || req.body.accessToken || req.body.token;

    // Kiểm tra có truyền token Google hay không
    if (!googleToken) {
      return res.status(400).json({ message: 'Google credential / access token khong duoc de trong' });
    }

    // Gọi service xác thực token với Google để lấy thông tin hồ sơ đáng tin cậy (googleId, email, name, picture)
    const googlePayload = await googleAuthService.verifyGoogleToken(googleToken);

    // Ưu tiên tìm người dùng theo googleId đã từng liên kết trước đó
    let user = await userModel.findByGoogleId(googlePayload.googleId);
    // Cờ báo cho frontend biết tài khoản vừa được liên kết với email cũ hay mới tạo hoàn toàn
    let accountLinked = false;
    let isNewUser = false;

    if (!user) {
      // Nếu chưa có theo googleId, kiểm tra xem email này đã tồn tại tài khoản cục bộ chưa
      user = await userModel.findByEmail(googlePayload.email);

      if (user) {
        // Không cho phép liên kết và đăng nhập nếu tài khoản hiện có đang bị khóa
        if (user.trangthai === 'Banned') {
          return res.status(403).json({ message: 'Tai khoan cua ban da bi khoa' });
        }

        // Liên kết tài khoản sẵn có với Google ID và cập nhật ảnh đại diện từ Google
        user = await userModel.linkGoogleAccount(
          user.manguoidung,
          googlePayload.googleId,
          googlePayload.picture
        );
        accountLinked = true;
      } else {
        // Nếu chưa tồn tại cả googleId lẫn email thì tạo mới tài khoản Google
        user = await userModel.createGoogle({
          hoTen: googlePayload.name,
          email: googlePayload.email,
          googleId: googlePayload.googleId,
          avatarUrl: googlePayload.picture,
        });
        isNewUser = true;
      }
    }

    // Kiểm tra lại trạng thái khóa cho trường hợp người dùng tìm thấy trực tiếp qua googleId
    if (user.trangthai === 'Banned') {
      return res.status(403).json({ message: 'Tai khoan cua ban da bi khoa' });
    }

    // Cấp JWT token của hệ thống và lấy danh sách sở thích hiện tại
    const token = generateToken(user);
    const prefs = await userModel.getPreferences(user.manguoidung);

    return res.status(200).json({
      token,
      accountLinked,
      isNewUser,
      user: {
        maNguoiDung: user.manguoidung,
        hoTen: user.hoten,
        email: user.email,
        avatarUrl: user.avatar_url,
        vaiTro: user.vaitro,
        phuongThucXacThuc: user.phuongthucxacthuc,
        soThich: prefs.map((p) => p.maloaihinh),
      },
    });
  } catch (err) {
    // Trả về 401 khi token Google không hợp lệ, hết hạn hoặc xác thực thất bại
    return res.status(401).json({ message: `Xac thuc Google that bai: ${err.message}` });
  }
};

// Lấy thông tin chi tiết của người dùng đang đăng nhập dựa trên JWT đã giải mã trong req.user
const getMe = async (req, res) => {
  try {
    // Truy vấn lại bản ghi mới nhất từ cơ sở dữ liệu theo mã người dùng trong token
    const user = await userModel.findById(req.user.maNguoiDung);
    if (!user) {
      return res.status(404).json({ message: 'Khong tim thay nguoi dung' });
    }

    // Lấy danh sách loại hình du lịch yêu thích của người dùng
    const prefs = await userModel.getPreferences(req.user.maNguoiDung);

    return res.status(200).json({
      maNguoiDung: user.manguoidung,
      hoTen: user.hoten,
      email: user.email,
      avatarUrl: user.avatar_url,
      ngaySinh: user.ngaysinh,
      vaiTro: user.vaitro,
      trangThai: user.trangthai,
      phuongThucXacThuc: user.phuongthucxacthuc,
      createdAt: user.created_at,
      soThich: prefs.map((p) => p.maloaihinh),
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật danh sách sở thích du lịch (mã loại hình) của người dùng hiện tại
const updatePreferences = async (req, res) => {
  try {
    const { maLoaiHinhList } = req.body;

    // Đảm bảo dữ liệu gửi lên là một mảng hợp lệ
    if (!Array.isArray(maLoaiHinhList)) {
      return res.status(400).json({ message: 'maLoaiHinhList phai la mot mang cac ma loai hinh' });
    }

    // Ghi đè danh sách sở thích trong cơ sở dữ liệu rồi đọc lại để trả về xác nhận
    await userModel.updatePreferences(req.user.maNguoiDung, maLoaiHinhList);
    const updatedPrefs = await userModel.getPreferences(req.user.maNguoiDung);

    return res.status(200).json({
      message: 'Cap nhat so thich thanh cong',
      soThich: updatedPrefs.map((p) => p.maloaihinh),
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật thông tin hồ sơ cá nhân (họ tên, ảnh đại diện, ngày sinh) và dọn ảnh đại diện cũ
const updateProfile = async (req, res) => {
  try {
    const { hoTen, avatarUrl, ngaySinh } = req.body;
    const maNguoiDung = req.user.maNguoiDung;

    // Nếu có truyền trường họ tên thì không được phép để chuỗi rỗng
    if (hoTen !== undefined && !hoTen.trim()) {
      return res.status(400).json({ message: 'Họ tên không được để trống' });
    }

    // Kiểm tra ngày sinh (nếu có truyền giá trị khác rỗng): đúng định dạng YYYY-MM-DD, năm >= 1900 và không lớn hơn ngày hiện tại
    let normalizedNgaySinh = ngaySinh;
    if (ngaySinh !== undefined && ngaySinh !== null && String(ngaySinh).trim() !== '') {
      const dobStr = String(ngaySinh).trim().substring(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) {
        return res.status(400).json({ message: 'Định dạng ngày sinh không hợp lệ (YYYY-MM-DD)' });
      }
      const [year, month, day] = dobStr.split('-').map(Number);
      const parsedDate = new Date(year, month - 1, day);
      const isValidCalendarDate =
        parsedDate.getFullYear() === year &&
        parsedDate.getMonth() === month - 1 &&
        parsedDate.getDate() === day;
      if (!isValidCalendarDate) {
        return res.status(400).json({ message: 'Ngày sinh không tồn tại trên lịch' });
      }
      if (year < 1900) {
        return res.status(400).json({ message: 'Năm sinh phải từ năm 1900 trở về sau' });
      }
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      if (dobStr > todayStr) {
        return res.status(400).json({ message: 'Ngày sinh không được lớn hơn ngày hiện tại' });
      }
      normalizedNgaySinh = dobStr;
    } else if (ngaySinh === '') {
      normalizedNgaySinh = null;
    }

    // Lấy thông tin người dùng hiện tại trước khi cập nhật để đối chiếu ảnh đại diện cũ
    const currentUser = await userModel.findById(maNguoiDung);
    if (!currentUser) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    const oldAvatarUrl = currentUser.avatar_url;

    // Chuẩn hóa avatarUrl: nếu không gửi thì giữ undefined (không sửa), nếu gửi chuỗi rỗng thì chuyển thành null (gỡ ảnh)
    const normalizedAvatarUrl =
      avatarUrl !== undefined
        ? avatarUrl && String(avatarUrl).trim()
          ? String(avatarUrl).trim()
          : null
        : undefined;

    // Thực hiện cập nhật hồ sơ trong cơ sở dữ liệu
    const updatedUser = await userModel.updateProfile(maNguoiDung, {
      hoTen,
      avatarUrl: normalizedAvatarUrl,
      ngaySinh: normalizedNgaySinh,
    });

    if (!updatedUser) {
      return res.status(404).json({ message: 'Không thể cập nhật hồ sơ người dùng' });
    }

    // Nếu người dùng đổi ảnh đại diện mới hoặc gỡ bỏ ảnh cũ,
    // xóa tệp ảnh cũ khỏi thư mục uploads/avatars để giải phóng dung lượng lưu trữ
    if (normalizedAvatarUrl !== undefined && normalizedAvatarUrl !== oldAvatarUrl && oldAvatarUrl) {
      await deleteAvatarFile(oldAvatarUrl);
    }

    // Chạy ngầm tác vụ quét dọn các tệp ảnh đại diện rác không còn người dùng nào sử dụng
    cleanupUnusedAvatars().catch((err) => {
      console.error('[Avatar Cleanup] Lỗi quét dọn tự động:', err.message);
    });

    // Lấy lại danh sách sở thích để trả về đầy đủ đối tượng user cho frontend đồng bộ state
    const prefs = await userModel.getPreferences(maNguoiDung);

    return res.status(200).json({
      message: 'Cập nhật thông tin hồ sơ thành công',
      user: {
        maNguoiDung: updatedUser.manguoidung,
        hoTen: updatedUser.hoten,
        email: updatedUser.email,
        avatarUrl: updatedUser.avatar_url,
        ngaySinh: updatedUser.ngaysinh,
        vaiTro: updatedUser.vaitro,
        trangThai: updatedUser.trangthai,
        phuongThucXacThuc: updatedUser.phuongthucxacthuc,
        createdAt: updatedUser.created_at,
        soThich: prefs.map((p) => p.maloaihinh),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: `Lỗi máy chủ: ${err.message}` });
  }
};

// Đổi mật khẩu dành riêng cho tài khoản đăng ký cục bộ
const changePassword = async (req, res) => {
  try {
    const { matKhauHienTai, matKhauMoi } = req.body;
    const maNguoiDung = req.user.maNguoiDung;

    // Kiểm tra người dùng còn tồn tại trong hệ thống hay không
    const user = await userModel.findById(maNguoiDung);
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    // Phân biệt tài khoản Google OAuth với tài khoản mật khẩu cục bộ:
    // chỉ cho phép đổi mật khẩu khi phương thức xác thực là 'local' và đã có mật khẩu băm
    if (user.phuongthucxacthuc !== 'local' || !user.matkhau_hash) {
      return res.status(400).json({
        message: 'Tài khoản của bạn đăng nhập thông qua Google OAuth. Bạn không cần và không thể đặt mật khẩu riêng trên TravelMate.',
      });
    }

    // Kiểm tra người dùng đã nhập đủ mật khẩu hiện tại và mật khẩu mới
    if (!matKhauHienTai || !matKhauMoi) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới' });
    }

    // Kiểm tra độ dài tối thiểu của mật khẩu mới
    if (matKhauMoi.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự' });
    }

    // Xác minh mật khẩu hiện tại có khớp với mật khẩu đã lưu trong cơ sở dữ liệu hay không
    const isMatch = await bcrypt.compare(matKhauHienTai, user.matkhau_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Mật khẩu hiện tại không chính xác' });
    }

    // Băm mật khẩu mới bằng bcrypt (salt rounds = 10) và lưu vào cơ sở dữ liệu
    const newHash = await bcrypt.hash(matKhauMoi, 10);
    await userModel.updatePassword(maNguoiDung, newHash);

    return res.status(200).json({ message: 'Đổi mật khẩu thành công' });
  } catch (err) {
    return res.status(500).json({ message: `Lỗi máy chủ: ${err.message}` });
  }
};

// Xử lý tải lên tệp ảnh đại diện sau khi middleware multer đã lưu file vào ổ đĩa
const uploadAvatar = async (req, res) => {
  try {
    // Kiểm tra request có đính kèm tệp hình ảnh hợp lệ hay không
    if (!req.file) {
      return res.status(400).json({ message: 'Vui lòng chọn tệp hình ảnh' });
    }
    // Tạo đường dẫn công khai để client lưu vào hồ sơ và hiển thị ảnh đại diện
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    return res.status(200).json({
      message: 'Tải ảnh đại diện thành công',
      avatarUrl,
    });
  } catch (err) {
    return res.status(500).json({ message: `Lỗi tải ảnh đại diện: ${err.message}` });
  }
};

// Xuất toàn bộ các hàm xử lý xác thực và tài khoản cho router sử dụng
module.exports = {
  register,
  login,
  googleAuth,
  getMe,
  updatePreferences,
  updateProfile,
  changePassword,
  uploadAvatar,
};
