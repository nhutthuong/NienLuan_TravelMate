// Điểm khởi chạy chính (entry point) của máy chủ backend TravelMate sử dụng Express.js
const express = require('express');
const cors = require('cors');
const path = require('path');
// Nạp các biến môi trường (cổng chạy, thông tin CSDL, khóa bí mật JWT...) từ file .env nằm cùng thư mục backend
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

// Nhập các module định tuyến (routes) tương ứng với từng nhóm chức năng nghiệp vụ
const authRoutes = require('./routes/authRoutes');
const locationRoutes = require('./routes/locationRoutes');
const attractionRoutes = require('./routes/attractionRoutes');
const hotelRoutes = require('./routes/hotelRoutes');
const aiRoutes = require('./routes/aiRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const historyRoutes = require('./routes/historyRoutes');
const adminRoutes = require('./routes/adminRoutes');
// Nhập các hàm tiện ích dọn dẹp tệp ảnh không còn được tham chiếu trong CSDL để tiết kiệm dung lượng đĩa
const { cleanupUnusedAvatars } = require('./utils/avatarStorage');
const { cleanupAllUnusedLocationImages } = require('./utils/locationStorage');

// Khởi tạo ứng dụng Express và xác định cổng lắng nghe (ưu tiên biến môi trường PORT, mặc định là 5000)
const app = express();
const PORT = process.env.PORT || 5000;

// Cấu hình các middleware dùng chung cho toàn bộ ứng dụng
// Cho phép frontend ở domain/cổng khác gọi API sang backend (Cross-Origin Resource Sharing)
app.use(cors());
// Tự động phân tích (parse) dữ liệu JSON gửi lên trong phần body của request thành đối tượng req.body
app.use(express.json());
// Phục vụ các tệp tĩnh người dùng/admin tải lên (avatar, lịch sử nhận diện, ảnh media) qua đường dẫn /uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Phục vụ kho ảnh địa điểm dùng chung với frontend qua đường dẫn /images
app.use('/images', express.static(path.join(__dirname, '../frontend/public/images')));

// Endpoint kiểm tra sức khỏe máy chủ (health check) để xác nhận backend đang hoạt động bình thường
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'TravelMate Backend is running' });
});

// Gắn (mount) từng nhóm route vào tiền tố URL tương ứng
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/attractions', attractionRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/admin', adminRoutes);
// Đặt locationRoutes ở cuối với tiền tố '/api' (chứa /locations, /categories, /amenities, /activities)
// để tránh ảnh hưởng đến thứ tự khớp các route cụ thể hơn ở trên
app.use('/api', locationRoutes);

// Middleware xử lý 404: chạy khi request không khớp với bất kỳ route nào đã khai báo phía trên
app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint khong ton tai' });
});

// Middleware xử lý lỗi tập trung (bắt buộc đủ 4 tham số err, req, res, next theo chuẩn Express)
// Bắt các lỗi chưa được xử lý trong chuỗi middleware/controller và trả về mã 500 cùng thông tin lỗi
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Loi he thong', error: err.message });
});

// Chỉ mở cổng lắng nghe thực tế khi không chạy trong môi trường kiểm thử tự động (NODE_ENV !== 'test')
// Giúp các bộ test (như Jest/Supertest) có thể import trực tiếp đối tượng app mà không gây xung đột cổng
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Backend server is running on port ${PORT}`);
    // Chạy ngầm tác vụ dọn dẹp ảnh đại diện thừa ngay khi server khởi động; dùng .catch để tránh lỗi làm sập server
    cleanupUnusedAvatars().catch((err) => {
      console.error('[Avatar Cleanup] Loi khi khoi dong:', err.message);
    });
    // Chạy ngầm tác vụ dọn dẹp ảnh địa điểm không còn được sử dụng trong CSDL
    cleanupAllUnusedLocationImages().catch((err) => {
      console.error('[Location Image Cleanup] Loi khi khoi dong:', err.message);
    });
  });
}

// Xuất đối tượng app để phục vụ kiểm thử hoặc tích hợp từ module khác
module.exports = app;
