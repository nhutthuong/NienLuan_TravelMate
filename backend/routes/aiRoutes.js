// Nhóm định tuyến cho tính năng nhận diện địa điểm bằng AI, được gắn tại tiền tố /api/ai trong server.js
const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { optionalAuth } = require('../middleware/authMiddleware');
const { uploadPredict } = require('../middleware/uploadMiddleware');

// POST /api/ai/predict: tiếp nhận ảnh du lịch từ người dùng để AI dự đoán địa điểm
// - optionalAuth: cho phép cả khách vãng lai dùng thử; nếu đã đăng nhập thì tự động lưu kết quả vào lịch sử
// - uploadPredict.single('image'): đọc một tệp ảnh từ trường 'image' vào bộ nhớ RAM (buffer) trước khi gửi sang AI service
router.post('/predict', optionalAuth, uploadPredict.single('image'), aiController.predict);

// Xuất router AI để đăng ký trong server.js
module.exports = router;

