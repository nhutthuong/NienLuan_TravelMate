// Nhóm định tuyến quản lý khách sạn và đánh giá khách sạn, gắn tại tiền tố /api/hotels
const express = require('express');
const router = express.Router();
const hotelController = require('../controllers/hotelController');
const { optionalAuth, verifyToken } = require('../middleware/authMiddleware');

// Lấy danh sách khách sạn (hỗ trợ lọc theo địa điểm, tiện nghi, giá...); dùng optionalAuth để gắn cờ yêu thích nếu đã đăng nhập
router.get('/', optionalAuth, hotelController.getHotels);
// Lấy các điểm tham quan/khách sạn ở gần khách sạn có mã :id (khai báo trước '/:id' để tránh nhầm nhánh)
router.get('/:id/nearby', hotelController.getHotelNearby);
// Lấy thông tin chi tiết của một khách sạn cùng tiện nghi, đánh giá và trạng thái wishlist (nếu có đăng nhập)
router.get('/:id', optionalAuth, hotelController.getHotelDetail);

// Các thao tác thêm/sửa/xóa đánh giá khách sạn đều bắt buộc đăng nhập (verifyToken)
// Gửi đánh giá mới cho khách sạn có mã :id
router.post('/:id/reviews', verifyToken, hotelController.addReview);
// Cập nhật đánh giá: hỗ trợ cả hai đường dẫn (không truyền :reviewId hoặc truyền rõ :reviewId)
router.put('/:id/reviews', verifyToken, hotelController.updateReview);
router.put('/:id/reviews/:reviewId', verifyToken, hotelController.updateReview);
// Xóa đánh giá: hỗ trợ cả hai đường dẫn tương tự thao tác cập nhật để tương thích với các màn hình phía frontend
router.delete('/:id/reviews', verifyToken, hotelController.deleteReview);
router.delete('/:id/reviews/:reviewId', verifyToken, hotelController.deleteReview);

// Xuất router khách sạn để server.js gắn vào /api/hotels
module.exports = router;

