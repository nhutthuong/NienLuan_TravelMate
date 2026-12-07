// Nhóm định tuyến xác thực và quản lý thông tin tài khoản người dùng, gắn tại tiền tố /api/auth
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');

// Các endpoint công khai không cần JWT: đăng ký tài khoản mới, đăng nhập truyền thống và đăng nhập bằng Google
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/google', authController.googleAuth);

// Các endpoint cá nhân yêu cầu đã đăng nhập hợp lệ (đi qua middleware verifyToken)
// Lấy thông tin hồ sơ hiện tại của người dùng dựa trên token
router.get('/me', verifyToken, authController.getMe);
// Cập nhật sở thích du lịch cá nhân (dùng cho gợi ý địa điểm phù hợp)
router.put('/preferences', verifyToken, authController.updatePreferences);
// Cập nhật thông tin hồ sơ cá nhân (họ tên, thông tin liên hệ...)
router.put('/profile', verifyToken, authController.updateProfile);
// Đổi mật khẩu tài khoản hiện tại
router.put('/password', verifyToken, authController.changePassword);
// Tải lên và cập nhật ảnh đại diện: xác thực token trước, sau đó Multer nhận 1 tệp ảnh ở trường 'avatar'
router.post('/avatar', verifyToken, uploadAvatar.single('avatar'), authController.uploadAvatar);

// Xuất router xác thực để server.js gắn vào /api/auth
module.exports = router;

