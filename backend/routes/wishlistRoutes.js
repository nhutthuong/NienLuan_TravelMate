// Nhóm định tuyến quản lý danh sách yêu thích (Wishlist) của thành viên, gắn tại tiền tố /api/wishlist
const express = require('express');
const router = express.Router();
const memberController = require('../controllers/memberController');
const { verifyToken } = require('../middleware/authMiddleware');

// Toàn bộ thao tác với danh sách yêu thích đều yêu cầu người dùng đã đăng nhập (verifyToken)
// Lấy toàn bộ danh sách mục yêu thích (địa điểm, khách sạn, điểm tham quan) của tài khoản hiện tại
router.get('/', verifyToken, memberController.getWishlist);
// Bật/tắt trạng thái yêu thích (nếu chưa có thì thêm vào, nếu đã có thì bỏ khỏi danh sách)
router.post('/toggle', verifyToken, memberController.toggleWishlist);
// Xóa một mục khỏi danh sách yêu thích: hỗ trợ cả phương thức POST và DELETE
// để đảm bảo tương thích với mọi client/thư viện HTTP khi gửi kèm dữ liệu trong request body
router.post('/remove', verifyToken, memberController.removeWishlist);
router.delete('/remove', verifyToken, memberController.removeWishlist);

// Xuất router danh sách yêu thích để server.js gắn vào /api/wishlist
module.exports = router;

