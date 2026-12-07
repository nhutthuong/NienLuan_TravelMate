// Controller quản lý địa điểm du lịch, tra cứu thời tiết theo tọa độ GPS và các danh mục dùng chung
const locationModel = require('../models/locationModel');
const attractionModel = require('../models/attractionModel');
const hotelModel = require('../models/hotelModel');
const weatherService = require('../services/weatherService');

/**
 * Lấy danh sách tất cả địa điểm du lịch có hỗ trợ tìm kiếm theo từ khóa và lọc theo loại hình.
 */
const getLocations = async (req, res) => {
  try {
    // Đọc từ khóa tìm kiếm và mã loại hình từ query string
    const { search, maLoaiHinh } = req.query;
    // Lấy mã người dùng hiện tại (nếu đã đăng nhập) để đánh dấu các địa điểm đã yêu thích
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Truy vấn danh sách địa điểm từ CSDL theo bộ lọc
    const locations = await locationModel.getAllLocations(
      {
        search: search || '',
        maLoaiHinh: maLoaiHinh || '',
      },
      currentUserId
    );

    // Trả về danh sách địa điểm
    return res.status(200).json(locations);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy thông tin chi tiết của một địa điểm kèm danh sách điểm tham quan, khách sạn
 * và các địa điểm liên quan.
 */
const getLocationDetail = async (req, res) => {
  try {
    // Lấy mã địa điểm từ tham số đường dẫn và mã người dùng hiện tại (nếu có)
    const { id } = req.params;
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Tìm thông tin chi tiết địa điểm gốc trong CSDL
    const location = await locationModel.getById(id, currentUserId);
    // Trả về 404 nếu địa điểm không tồn tại
    if (!location) {
      return res.status(404).json({ message: 'Khong tim thay dia diem' });
    }

    // Truy vấn song song bằng Promise.all để giảm thời gian chờ:
    // - Tối đa 50 điểm tham quan thuộc địa điểm
    // - Tối đa 50 khách sạn thuộc địa điểm
    // - Tối đa 6 địa điểm du lịch liên quan
    const [attractions, hotels, relatedLocations] = await Promise.all([
      attractionModel.getSuggestedAttractions(id, currentUserId, 50),
      hotelModel.getSuggestedHotels(id, currentUserId, 50),
      locationModel.getRelatedLocations(id, 6),
    ]);

    // Gộp thông tin chi tiết địa điểm với các danh sách liên kết rồi trả về client
    return res.status(200).json({
      ...location,
      attractions,
      hotels,
      relatedLocations,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Tra cứu thông tin thời tiết hiện tại và dự báo cho địa điểm dựa trên tọa độ GPS (vĩ độ, kinh độ).
 */
const getLocationWeather = async (req, res) => {
  try {
    // Lấy mã địa điểm và truy vấn bản ghi tương ứng từ CSDL
    const { id } = req.params;
    const location = await locationModel.getById(id);
    if (!location) {
      return res.status(404).json({ message: 'Khong tim thay dia diem' });
    }

    // Kiểm tra địa điểm đã được cập nhật đầy đủ tọa độ GPS (vĩ độ, kinh độ) hay chưa
    if (location.viDo === null || location.viDo === undefined || location.kinhDo === null || location.kinhDo === undefined) {
      return res.status(400).json({ message: 'Dia diem chua co toa do GPS de tra cuu thoi tiet' });
    }

    // Gọi dịch vụ thời tiết bên ngoài bằng tọa độ GPS của địa điểm
    const weather = await weatherService.getWeatherByCoords(location.viDo, location.kinhDo);
    // Trả về thông tin địa điểm kết hợp với dữ liệu thời tiết vừa nhận được
    return res.status(200).json({
      maDiaDiem: location.maDiaDiem,
      ten: location.ten,
      tinhThanh: location.tinhThanh,
      viDo: location.viDo,
      kinhDo: location.kinhDo,
      ...weather,
    });
  } catch (err) {
    // Trả về mã 503 (Service Unavailable) khi không thể lấy dữ liệu từ dịch vụ thời tiết
    return res.status(503).json({ message: `Khong the tai du lieu thoi tiet: ${err.message}` });
  }
};

/**
 * Lấy danh sách tất cả loại hình du lịch phục vụ hiển thị và lọc dữ liệu.
 */
const getCategories = async (req, res) => {
  try {
    const categories = await locationModel.getAllCategories();
    return res.status(200).json(categories);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy danh sách tất cả tiện ích lưu trú/du lịch trong hệ thống.
 */
const getAmenities = async (req, res) => {
  try {
    const amenities = await locationModel.getAllAmenities();
    return res.status(200).json(amenities);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy danh sách tất cả hoạt động trải nghiệm du lịch trong hệ thống.
 */
const getActivities = async (req, res) => {
  try {
    const activities = await locationModel.getAllActivities();
    return res.status(200).json(activities);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xuất các hàm xử lý để gắn vào định tuyến địa điểm và danh mục
module.exports = {
  getLocations,
  getLocationDetail,
  getLocationWeather,
  getCategories,
  getAmenities,
  getActivities,
};

