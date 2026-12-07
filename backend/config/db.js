// Cấu hình kết nối cơ sở dữ liệu PostgreSQL bằng cơ chế Connection Pool của thư viện pg
const path = require('path');
const { Pool } = require('pg');

// Nạp các biến môi trường từ file backend/.env để lấy thông số kết nối CSDL
// (đảm bảo hoạt động ngay cả khi file này được import trực tiếp từ script hoặc file test)
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// Khởi tạo nhóm kết nối (Pool) giúp tái sử dụng các kết nối thay vì phải mở/đóng mới cho từng câu truy vấn
const pool = new Pool({
  // Địa chỉ máy chủ PostgreSQL (mặc định chạy trên máy cục bộ localhost)
  host: process.env.DB_HOST || 'localhost',
  // Cổng kết nối PostgreSQL, chuyển đổi từ chuỗi sang số nguyên hệ thập phân (mặc định 5432)
  port: parseInt(process.env.DB_PORT || '5432', 10),
  // Tên tài khoản đăng nhập PostgreSQL
  user: process.env.DB_USER || 'postgres',
  // Mật khẩu đăng nhập PostgreSQL lấy từ biến môi trường để tránh lộ thông tin nhạy cảm trong mã nguồn
  password: process.env.DB_PASSWORD,
  // Tên cơ sở dữ liệu của ứng dụng TravelMate
  database: process.env.DB_NAME || 'travelmate_db',
});

// Biến cờ đảm bảo thông báo kết nối CSDL thành công chỉ được in ra console đúng một lần duy nhất
let isConnectedLogged = false;

// Lắng nghe sự kiện khi pool thiết lập thành công một kết nối mới tới PostgreSQL
pool.on('connect', () => {
  if (!isConnectedLogged) {
    console.log('Connected to PostgreSQL database:', process.env.DB_NAME || 'travelmate_db');
    isConnectedLogged = true;
  }
});

// Lắng nghe lỗi phát sinh bất ngờ trên các kết nối đang ở trạng thái nhàn rỗi trong pool
// Tránh tình trạng lỗi chưa được bắt (unhandled error) làm dừng đột ngột tiến trình Node.js
pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

// Xuất ra hàm query tiện lợi (hỗ trợ truy vấn tham số hóa $1, $2... chống SQL Injection)
// cùng đối tượng pool gốc để phục vụ các thao tác nâng cao như giao dịch (transaction)
module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};

