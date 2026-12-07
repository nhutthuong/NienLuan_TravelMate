// Nhóm định tuyến quản lý điểm tham quan và đánh giá điểm tham quan, gắn tại tiền tố /api/attractions
const express = require('express');
const router = express.Router();
const attractionController = require('../controllers/attractionController');
const { optionalAuth, verifyToken } = require('../middleware/authMiddleware');

// Lấy danh sách điểm tham quan (có hỗ trợ lọc/tìm kiếm); dùng optionalAuth để trả kèm trạng thái yêu thích nếu đã đăng nhập
router.get('/', optionalAuth, attractionController.getAttractions);
// Lấy danh sách địa điểm/khách sạn lân cận của một điểm tham quan (đặt trước route '/:id' để khớp đường dẫn rõ ràng)
router.get('/:id/nearby', attractionController.getAttractionNearby);
// Lấy thông tin chi tiết một điểm tham quan kèm đánh giá và trạng thái wishlist của người dùng (nếu có đăng nhập)
router.get('/:id', optionalAuth, attractionController.getAttractionDetail);

// Các thao tác đánh giá điểm tham quan đều yêu cầu đăng nhập (verifyToken)
// Thêm mới đánh giá cho điểm tham quan có mã :id
router.post('/:id/reviews', verifyToken, attractionController.addReview);
// Cập nhật đánh giá: hỗ trợ cả hai dạng URL (tự xác định theo tài khoản hiện tại hoặc chỉ định rõ :reviewId)
router.put('/:id/reviews', verifyToken, attractionController.updateReview);
router.put('/:id/reviews/:reviewId', verifyToken, attractionController.updateReview);
// Xóa đánh giá: tương tự hỗ trợ xóa theo đánh giá của chính người dùng hoặc theo mã :reviewId cụ thể
router.delete('/:id/reviews', verifyToken, attractionController.deleteReview);
router.delete('/:id/reviews/:reviewId', verifyToken, attractionController.deleteReview);

// Xuất router điểm tham quan để server.js gắn vào /api/attractions
module.exports = router;

