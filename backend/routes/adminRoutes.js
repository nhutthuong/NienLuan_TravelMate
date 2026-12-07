// Nhóm định tuyến dành riêng cho trang quản trị (Admin), được gắn tại tiền tố /api/admin trong server.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken, requireAdmin } = require('../middleware/authMiddleware');
const { uploadMedia, uploadLocationImage } = require('../middleware/uploadMiddleware');

// Áp dụng chuỗi middleware bảo vệ cho toàn bộ các route phía dưới:
// 1) verifyToken: bắt buộc có JWT hợp lệ và tài khoản không bị khóa
// 2) requireAdmin: bắt buộc vai trò người dùng là Admin
router.use(verifyToken, requireAdmin);

// Thống kê tổng quan hệ thống (số lượng người dùng, địa điểm, đánh giá, lượt nhận diện...)
router.get('/stats', adminController.getStats);

// Quản lý người dùng: lấy danh sách tài khoản và khóa/mở khóa trạng thái tài khoản theo mã id
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);

// Quản lý địa điểm du lịch: thêm mới, cập nhật, xóa, tải ảnh đại diện địa điểm và dọn dẹp ảnh thừa
router.post('/locations', adminController.createLocation);
router.put('/locations/:id', adminController.updateLocation);
router.delete('/locations/:id', adminController.deleteLocation);
// Nhận một tệp ảnh từ trường form-data có tên 'image' và lưu vào thư mục ảnh địa điểm
router.post('/locations/upload-image', uploadLocationImage.single('image'), adminController.uploadLocationImage);
router.post('/locations/cleanup-images', adminController.cleanupLocationImages);

// Quản lý điểm tham quan: tạo mới, chỉnh sửa thông tin và xóa theo mã id
router.post('/attractions', adminController.createAttraction);
router.put('/attractions/:id', adminController.updateAttraction);
router.delete('/attractions/:id', adminController.deleteAttraction);

// Quản lý khách sạn: tạo mới, chỉnh sửa thông tin và xóa theo mã id
router.post('/hotels', adminController.createHotel);
router.put('/hotels/:id', adminController.updateHotel);
router.delete('/hotels/:id', adminController.deleteHotel);

// Quản lý và kiểm duyệt đánh giá (hỗ trợ cả đánh giá khách sạn và điểm tham quan qua tham số :type)
router.get('/reviews', adminController.getReviews);
router.patch('/reviews/:type/:id/status', adminController.updateReviewStatus);
router.delete('/reviews/:type/:id', adminController.deleteReview);

// Quản lý danh mục tiện nghi khách sạn (thêm, sửa, xóa)
router.post('/amenities', adminController.createAmenity);
router.put('/amenities/:id', adminController.updateAmenity);
router.delete('/amenities/:id', adminController.deleteAmenity);

// Quản lý danh mục hoạt động/trải nghiệm tại điểm tham quan (thêm, sửa, xóa)
router.post('/activities', adminController.createActivity);
router.put('/activities/:id', adminController.updateActivity);
router.delete('/activities/:id', adminController.deleteActivity);

// Tải lên ảnh media chung (nhận một tệp từ trường 'image' và lưu vào thư mục uploads/media)
router.post('/upload', uploadMedia.single('image'), adminController.uploadImage);

// Xuất router quản trị để server.js đăng ký vào ứng dụng Express
module.exports = router;

