// Nhóm định tuyến quản lý lịch sử nhận diện ảnh AI của thành viên, gắn tại tiền tố /api/history
const express = require('express');
const router = express.Router();
const memberController = require('../controllers/memberController');
const { verifyToken } = require('../middleware/authMiddleware');

// Toàn bộ thao tác lịch sử đều thuộc dữ liệu riêng tư nên bắt buộc qua middleware verifyToken
// Lấy danh sách lịch sử nhận diện ảnh của người dùng hiện tại
router.get('/', verifyToken, memberController.getHistory);
// Xóa toàn bộ lịch sử nhận diện của người dùng hiện tại
router.delete('/', verifyToken, memberController.clearHistory);
// Xóa một mục lịch sử cụ thể theo mã :id
router.delete('/:id', verifyToken, memberController.deleteHistory);
// Cập nhật ghi chú cá nhân cho một bản ghi lịch sử theo mã :id
router.patch('/:id/note', verifyToken, memberController.updateHistoryNote);

// Xuất router lịch sử để server.js gắn vào /api/history
module.exports = router;

