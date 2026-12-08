// Controller quản lý các nghiệp vụ điểm tham quan: tra cứu danh sách, chi tiết, điểm lân cận và đánh giá
const attractionModel = require('../models/attractionModel');
const hotelModel = require('../models/hotelModel');
const nearbyService = require('../services/nearbyService');
const moderationService = require('../services/moderationService');

/**
 * Lấy danh sách điểm tham quan có hỗ trợ lọc theo địa điểm, loại hình và từ khóa tìm kiếm.
 */
const getAttractions = async (req, res) => {
  try {
    // Đọc các tiêu chí lọc từ tham số truy vấn (query string)
    const { maDiaDiem, maLoaiHinh, search } = req.query;
    // Lấy mã người dùng hiện tại (nếu đã đăng nhập) để xác định trạng thái yêu thích của từng mục
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Truy vấn danh sách điểm tham quan từ CSDL theo bộ lọc đã chuẩn hóa
    const attractions = await attractionModel.getAllAttractions(
      {
        maDiaDiem: maDiaDiem || '',
        maLoaiHinh: maLoaiHinh || '',
        search: search || '',
      },
      currentUserId
    );

    // Trả về danh sách điểm tham quan cho client
    return res.status(200).json(attractions);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy thông tin chi tiết của một điểm tham quan theo mã định danh.
 */
const getAttractionDetail = async (req, res) => {
  try {
    // Lấy mã điểm tham quan từ tham số đường dẫn và mã người dùng hiện tại (nếu có)
    const { id } = req.params;
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Tìm thông tin chi tiết điểm tham quan trong CSDL
    const attraction = await attractionModel.getById(id, currentUserId);
    // Trả về lỗi 404 nếu không tồn tại điểm tham quan tương ứng
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    // Trả về dữ liệu chi tiết điểm tham quan
    return res.status(200).json(attraction);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Tìm danh sách các điểm tham quan và khách sạn lân cận trong cùng địa điểm dựa trên tọa độ GPS.
 */
const getAttractionNearby = async (req, res) => {
  try {
    // Lấy mã điểm tham quan trung tâm và bán kính tìm kiếm tùy chọn (tính bằng mét)
    const { id } = req.params;
    const radiusMeters = req.query.radius ? parseInt(req.query.radius, 10) : null;

    // Kiểm tra sự tồn tại của điểm tham quan làm tâm tìm kiếm
    const attraction = await attractionModel.getById(id);
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    // Truy vấn song song toàn bộ điểm tham quan và khách sạn thuộc cùng địa điểm bằng Promise.all
    const [sameLocAttractions, sameLocHotels] = await Promise.all([
      attractionModel.getAllAttractions({ maDiaDiem: attraction.maDiaDiem }),
      hotelModel.getAllHotels({ maDiaDiem: attraction.maDiaDiem }),
    ]);

    // Tính khoảng cách và lọc các địa điểm lân cận xung quanh tọa độ điểm tham quan hiện tại
    // Bán kính truyền vào được giới hạn an toàn trong khoảng 500m đến 50.000m, tối đa 20 kết quả
    const internal = nearbyService.buildInternalNearby({
      currentType: 'attraction',
      currentId: attraction.maDiemTQ,
      lat: attraction.viDo,
      lng: attraction.kinhDo,
      attractions: sameLocAttractions,
      hotels: sameLocHotels,
      radiusMeters: radiusMeters ? Math.min(Math.max(radiusMeters, 500), 50000) : null,
      limit: 20,
    });

    // Trả về thông tin điểm trung tâm cùng danh sách các địa điểm lân cận đã sắp xếp
    return res.status(200).json({
      center: {
        id: attraction.maDiemTQ,
        type: 'attraction',
        ten: attraction.ten,
        viDo: attraction.viDo,
        kinhDo: attraction.kinhDo,
      },
      internal,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Gửi đánh giá mới (điểm số và bình luận) cho một điểm tham quan.
 */
const addReview = async (req, res) => {
  try {
    // Lấy mã điểm tham quan, nội dung đánh giá từ body và mã người dùng đã xác thực
    const { id } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    // Chuyển đổi và kiểm tra điểm đánh giá phải nằm trong khoảng hợp lệ từ 1.0 đến 5.0
    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    // Xác minh điểm tham quan cần đánh giá có tồn tại trong hệ thống
    const attraction = await attractionModel.getById(id);
    if (!attraction) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan' });
    }

    // Kiểm duyệt bình luận tự động 2 lớp (bộ lọc luật nhanh + Gemini AI) trước khi lưu vào CSDL
    const cleanComment = binhLuan ? binhLuan.trim() : '';
    const moderation = await moderationService.moderateComment(cleanComment, {
      targetType: 'attraction',
      targetName: attraction.ten || '',
    });

    // Lưu đánh giá vào CSDL cùng trạng thái kiểm duyệt ('Approved' hoặc 'Flagged')
    const review = await attractionModel.addReview(
      currentUserId,
      id,
      ratingVal,
      cleanComment,
      moderation.status
    );

    // Trả về thông báo phù hợp cùng thông tin kiểm duyệt và bản ghi đánh giá vừa tạo
    return res.status(200).json({
      message: moderation.flagged
        ? 'Đánh giá của bạn đã được ghi nhận và tạm chuyển sang trạng thái chờ Quản trị viên kiểm duyệt.'
        : 'Gui danh gia thanh cong',
      data: review,
      moderation,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Cập nhật điểm số và bình luận cho đánh giá điểm tham quan của chính người dùng hiện tại.
 */
const updateReview = async (req, res) => {
  try {
    // Lấy mã điểm tham quan, mã đánh giá (nếu truyền trên URL), dữ liệu mới và mã người dùng
    const { id, reviewId } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    // Kiểm tra tính hợp lệ của điểm đánh giá (từ 1.0 đến 5.0)
    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    // Yêu cầu nội dung bình luận không được để trống khi cập nhật
    if (!binhLuan || !binhLuan.trim()) {
      return res.status(400).json({ message: 'Noi dung binh luan khong duoc de trong' });
    }

    // Kiểm duyệt lại nội dung bình luận sau khi chỉnh sửa bằng dịch vụ AI
    const cleanComment = binhLuan.trim();
    const attraction = await attractionModel.getById(id);
    const moderation = await moderationService.moderateComment(cleanComment, {
      targetType: 'attraction',
      targetName: attraction?.ten || '',
    });

    // Cập nhật bản ghi đánh giá trong CSDL (chỉ áp dụng với đánh giá thuộc sở hữu người dùng)
    const review = await attractionModel.updateUserReview(
      currentUserId,
      id,
      ratingVal,
      cleanComment,
      reviewId || null,
      moderation.status
    );

    // Trả về 404 nếu không tìm thấy đánh giá phù hợp hoặc người dùng không có quyền sửa
    if (!review) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de cap nhat hoac ban khong co quyen' });
    }

    // Trả về kết quả đánh giá sau khi cập nhật kèm trạng thái kiểm duyệt
    return res.status(200).json({
      message: moderation.flagged
        ? 'Đánh giá sau khi chỉnh sửa có nội dung cần xem xét và đã chuyển sang chờ Quản trị viên kiểm duyệt.'
        : 'Cap nhat danh gia thanh cong',
      data: review,
      moderation,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Xóa đánh giá điểm tham quan của chính người dùng hiện tại.
 */
const deleteReview = async (req, res) => {
  try {
    // Lấy mã điểm tham quan, mã đánh giá (tùy chọn) và mã người dùng đang đăng nhập
    const { id, reviewId } = req.params;
    const currentUserId = req.user.maNguoiDung;

    // Thực hiện xóa đánh giá trong CSDL kèm điều kiện xác thực chủ sở hữu
    const deleted = await attractionModel.deleteUserReview(
      currentUserId,
      id,
      reviewId || null
    );

    // Trả về 404 nếu đánh giá không tồn tại hoặc người dùng không có quyền xóa
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de xoa hoac ban khong co quyen' });
    }

    // Trả về thông báo xóa thành công kèm dữ liệu bản ghi đã xóa
    return res.status(200).json({
      message: 'Xoa danh gia thanh cong',
      data: deleted,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xuất các hàm xử lý để sử dụng trong định tuyến điểm tham quan
module.exports = {
  getAttractions,
  getAttractionDetail,
  getAttractionNearby,
  addReview,
  updateReview,
  deleteReview,
};

