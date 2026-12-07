// Cấu hình Multer để tiếp nhận, kiểm tra định dạng và lưu trữ tệp ảnh tải lên cho từng nghiệp vụ
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Xác định đường dẫn tuyệt đối tới các thư mục lưu trữ ảnh trong thư mục backend/uploads
const mediaDir = path.join(__dirname, '../uploads/media');
const historyDir = path.join(__dirname, '../uploads/history');
const avatarDir = path.join(__dirname, '../uploads/avatars');

// Kiểm tra và tự động tạo các thư mục lưu trữ (kèm thư mục cha nếu chưa có nhờ recursive: true)
if (!fs.existsSync(mediaDir)) {
  fs.mkdirSync(mediaDir, { recursive: true });
}
if (!fs.existsSync(historyDir)) {
  fs.mkdirSync(historyDir, { recursive: true });
}
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

// Bộ lọc tệp dùng chung: chỉ cho phép tải lên các định dạng ảnh phổ biến nhằm đảm bảo an toàn hệ thống
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    // Hợp lệ -> chấp nhận tệp
    cb(null, true);
  } else {
    // Không hợp lệ -> từ chối tệp và trả về lỗi mô tả rõ định dạng được hỗ trợ
    cb(new Error('Dinh dang tep khong duoc ho tro. Vui long tai len anh JPG, PNG hoac WEBP.'), false);
  }
};

// 1. Cấu hình upload cho tính năng nhận diện ảnh bằng AI:
// Lưu ảnh tạm trong bộ nhớ RAM (req.file.buffer) để gửi nhanh sang dịch vụ AI,
// sau đó controller mới quyết định có lưu xuống ổ đĩa (thư mục history) hay không
const memoryStorage = multer.memoryStorage();

const uploadPredict = multer({
  storage: memoryStorage,
  // Giới hạn kích thước tệp tối đa 10MB
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter,
});

// 2. Cấu hình upload ảnh media dùng chung (ví dụ ảnh khách sạn, điểm tham quan do admin tải lên)
const mediaDiskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, mediaDir);
  },
  filename: (req, file, cb) => {
    // Giữ lại phần mở rộng gốc ở dạng chữ thường và ghép thêm mốc thời gian + số ngẫu nhiên để tránh trùng tên
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `media-${uniqueSuffix}${ext}`);
  },
});

const uploadMedia = multer({
  storage: mediaDiskStorage,
  // Giới hạn kích thước tối đa 10MB
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter,
});

// 3. Cấu hình upload ảnh đại diện (avatar) cho người dùng
const avatarDiskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req, file, cb) => {
    // Tạo tên tệp duy nhất với tiền tố avatar- để tránh xung đột khi nhiều người dùng tải ảnh cùng lúc
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `avatar-${uniqueSuffix}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: avatarDiskStorage,
  // Ảnh đại diện thường nhẹ hơn nên giới hạn tối đa 5MB
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
});

// 4. Cấu hình upload ảnh địa điểm du lịch: lưu trực tiếp vào thư mục public/images của frontend
// để cả frontend lẫn backend (qua static route /images) đều truy cập được đồng nhất
const locationImagesDir = path.resolve(__dirname, '../../frontend/public/images');
if (!fs.existsSync(locationImagesDir)) {
  fs.mkdirSync(locationImagesDir, { recursive: true });
}

const locationDiskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, locationImagesDir);
  },
  filename: (req, file, cb) => {
    // Lấy phần mở rộng tệp (mặc định .jpg nếu tệp gốc không có đuôi)
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    // Làm sạch tên gốc: bỏ dấu tiếng Việt (NFD + xóa dấu thanh), thay ký tự đặc biệt thành '_', cắt tối đa 30 ký tự
    const cleanBase = path.basename(file.originalname, ext)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '_')
      .slice(0, 30);
    // Ghép hậu tố thời gian + số ngẫu nhiên để tên tệp vừa dễ nhận biết vừa không bị ghi đè
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e4)}`;
    cb(null, `location_${cleanBase || 'img'}_${uniqueSuffix}${ext}`);
  },
});

const uploadLocationImage = multer({
  storage: locationDiskStorage,
  // Giới hạn kích thước tối đa 10MB
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter,
});

// Xuất các middleware upload và đường dẫn thư mục lưu trữ để routes, controllers và utils dùng chung
module.exports = {
  uploadPredict,
  uploadMedia,
  uploadAvatar,
  uploadLocationImage,
  mediaDir,
  historyDir,
  avatarDir,
  locationImagesDir,
};

