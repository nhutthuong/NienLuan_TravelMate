// Nhóm định tuyến dữ liệu địa điểm du lịch và các danh mục tra cứu chung, gắn tại tiền tố /api trong server.js
const express = require('express');
const router = express.Router();
const locationController = require('../controllers/locationController');
const { optionalAuth } = require('../middleware/authMiddleware');

// Lấy danh sách tất cả địa điểm du lịch (hỗ trợ tìm kiếm, lọc và cá nhân hóa gợi ý nếu người dùng đã đăng nhập)
router.get('/locations', optionalAuth, locationController.getLocations);
// Lấy thông tin thời tiết thực tế của một địa điểm cụ thể (đặt trước '/locations/:id' để khớp chính xác đường dẫn con)
router.get('/locations/:id/weather', locationController.getLocationWeather);
// Lấy thông tin chi tiết một địa điểm kèm danh sách điểm tham quan, khách sạn và trạng thái yêu thích (nếu có đăng nhập)
router.get('/locations/:id', optionalAuth, locationController.getLocationDetail);

// Các endpoint danh mục công khai dùng cho bộ lọc tìm kiếm và biểu mẫu quản trị
// Lấy danh sách loại hình/danh mục địa điểm
router.get('/categories', locationController.getCategories);
// Lấy danh sách tiện nghi khách sạn
router.get('/amenities', locationController.getAmenities);
// Lấy danh sách hoạt động trải nghiệm tại điểm tham quan
router.get('/activities', locationController.getActivities);

// Xuất router địa điểm & danh mục để server.js gắn vào /api
module.exports = router;

