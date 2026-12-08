// Controller quản lý các nghiệp vụ khách sạn: tra cứu, lọc/sắp xếp, xem chi tiết, tìm điểm lân cận và đánh giá
const hotelModel = require('../models/hotelModel');
const attractionModel = require('../models/attractionModel');
const nearbyService = require('../services/nearbyService');
const moderationService = require('../services/moderationService');

/**
 * Lấy danh sách khách sạn có hỗ trợ lọc theo địa điểm, loại hình, khoảng giá,
 * số sao, từ khóa tìm kiếm và tùy chọn sắp xếp.
 */
const getHotels = async (req, res) => {
  try {
    // Đọc các tham số lọc và sắp xếp từ chuỗi truy vấn (query string)
    const { maDiaDiem, maLoaiHinh, minPrice, maxPrice, soSao, search, sort } = req.query;
    // Lấy mã người dùng hiện tại (nếu đã đăng nhập) để kèm trạng thái yêu thích
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Gọi model truy vấn danh sách khách sạn với các giá trị mặc định cho tham số không truyền
    const hotels = await hotelModel.getAllHotels(
      {
        maDiaDiem: maDiaDiem || '',
        maLoaiHinh: maLoaiHinh || '',
        minPrice: minPrice || null,
        maxPrice: maxPrice || null,
        soSao: soSao || null,
        search: search || '',
        sort: sort || '',
      },
      currentUserId
    );

    // Trả về danh sách khách sạn phù hợp
    return res.status(200).json(hotels);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy thông tin chi tiết của một khách sạn theo mã định danh.
 */
const getHotelDetail = async (req, res) => {
  try {
    // Lấy mã khách sạn từ tham số URL và mã người dùng hiện tại (nếu có)
    const { id } = req.params;
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Truy vấn chi tiết khách sạn trong CSDL
    const hotel = await hotelModel.getById(id, currentUserId);
    // Trả về 404 nếu không tìm thấy khách sạn
    if (!hotel) {
      return res.status(404).json({ message: 'Khong tim thay khach san' });
    }

    // Trả về dữ liệu chi tiết khách sạn
    return res.status(200).json(hotel);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Tìm các điểm tham quan và khách sạn khác ở gần khách sạn hiện tại dựa trên tọa độ GPS.
 */
const getHotelNearby = async (req, res) => {
  try {
    // Lấy mã khách sạn trung tâm và bán kính tìm kiếm tùy chọn (đơn vị mét)
    const { id } = req.params;
    const radiusMeters = req.query.radius ? parseInt(req.query.radius, 10) : null;

    // Kiểm tra khách sạn trung tâm có tồn tại trong CSDL hay không
    const hotel = await hotelModel.getById(id);
    if (!hotel) {
      return res.status(404).json({ message: 'Khong tim thay khach san' });
    }

    // Truy vấn song song tất cả điểm tham quan và khách sạn cùng địa điểm bằng Promise.all
    const [sameLocAttractions, sameLocHotels] = await Promise.all([
      attractionModel.getAllAttractions({ maDiaDiem: hotel.maDiaDiem }),
      hotelModel.getAllHotels({ maDiaDiem: hotel.maDiaDiem }),
    ]);

    // Tính khoảng cách từ tọa độ khách sạn hiện tại tới các điểm cùng địa điểm
    // Bán kính được giới hạn trong khoảng 500m đến 50.000m (nếu có truyền) và lấy tối đa 20 mục gần nhất
    const internal = nearbyService.buildInternalNearby({
      currentType: 'hotel',
      currentId: hotel.maKhachSan,
      lat: hotel.viDo,
      lng: hotel.kinhDo,
      attractions: sameLocAttractions,
      hotels: sameLocHotels,
      radiusMeters: radiusMeters ? Math.min(Math.max(radiusMeters, 500), 50000) : null,
      limit: 20,
    });

    // Trả về tọa độ tâm (khách sạn hiện tại) và danh sách các điểm lân cận
    return res.status(200).json({
      center: {
        id: hotel.maKhachSan,
        type: 'hotel',
        ten: hotel.ten,
        viDo: hotel.viDo,
        kinhDo: hotel.kinhDo,
      },
      internal,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Gửi đánh giá mới (điểm số và bình luận) cho một khách sạn.
 */
const addReview = async (req, res) => {
  try {
    // Lấy mã khách sạn, thông tin đánh giá từ body và mã người dùng đã xác thực
    const { id } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    // Chuyển điểm đánh giá sang số thực và kiểm tra phạm vi hợp lệ từ 1.0 đến 5.0
    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    // Kiểm tra khách sạn cần đánh giá có tồn tại hay không
    const hotel = await hotelModel.getById(id);
    if (!hotel) {
      return res.status(404).json({ message: 'Khong tim thay khach san' });
    }

    // Kiểm duyệt bình luận tự động 2 lớp (bộ lọc luật nhanh + Gemini AI) trước khi lưu vào CSDL
    const cleanComment = binhLuan ? binhLuan.trim() : '';
    const moderation = await moderationService.moderateComment(cleanComment, {
      targetType: 'hotel',
      targetName: hotel.ten || '',
    });

    // Lưu đánh giá mới vào CSDL cùng trạng thái kiểm duyệt ('Approved' hoặc 'Flagged')
    const review = await hotelModel.addReview(
      currentUserId,
      id,
      ratingVal,
      cleanComment,
      moderation.status
    );

    // Trả về thông báo phù hợp cùng thông tin kiểm duyệt và dữ liệu đánh giá vừa lưu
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
 * Cập nhật điểm số và nội dung bình luận cho đánh giá khách sạn của người dùng hiện tại.
 */
const updateReview = async (req, res) => {
  try {
    // Lấy mã khách sạn, mã đánh giá (tùy chọn), dữ liệu cập nhật và mã người dùng
    const { id, reviewId } = req.params;
    const { danhGia, binhLuan } = req.body;
    const currentUserId = req.user.maNguoiDung;

    // Kiểm tra điểm đánh giá phải nằm trong khoảng 1.0 đến 5.0
    const ratingVal = parseFloat(danhGia);
    if (isNaN(ratingVal) || ratingVal < 1 || ratingVal > 5) {
      return res.status(400).json({ message: 'Diem danh gia phai la so tu 1.0 den 5.0' });
    }

    // Bắt buộc nội dung bình luận không được rỗng khi chỉnh sửa đánh giá
    if (!binhLuan || !binhLuan.trim()) {
      return res.status(400).json({ message: 'Noi dung binh luan khong duoc de trong' });
    }

    // Kiểm duyệt lại nội dung bình luận mới bằng dịch vụ AI trước khi cập nhật
    const cleanComment = binhLuan.trim();
    const hotel = await hotelModel.getById(id);
    const moderation = await moderationService.moderateComment(cleanComment, {
      targetType: 'hotel',
      targetName: hotel?.ten || '',
    });

    // Cập nhật đánh giá trong CSDL (kiểm tra đúng chủ sở hữu là người dùng hiện tại)
    const review = await hotelModel.updateUserReview(
      currentUserId,
      id,
      ratingVal,
      cleanComment,
      reviewId || null,
      moderation.status
    );

    // Trả về 404 nếu không tìm thấy đánh giá hoặc người dùng không có quyền cập nhật
    if (!review) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de cap nhat hoac ban khong co quyen' });
    }

    // Trả về dữ liệu đánh giá đã được cập nhật kèm kết quả kiểm duyệt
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
 * Xóa đánh giá khách sạn thuộc quyền sở hữu của người dùng hiện tại.
 */
const deleteReview = async (req, res) => {
  try {
    // Lấy mã khách sạn, mã đánh giá (tùy chọn) và mã người dùng đang đăng nhập
    const { id, reviewId } = req.params;
    const currentUserId = req.user.maNguoiDung;

    // Thực hiện xóa bản ghi đánh giá của người dùng hiện tại trong CSDL
    const deleted = await hotelModel.deleteUserReview(
      currentUserId,
      id,
      reviewId || null
    );

    // Trả về 404 nếu không tìm thấy đánh giá phù hợp hoặc không đủ quyền xóa
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay danh gia de xoa hoac ban khong co quyen' });
    }

    // Trả về thông báo xóa thành công cùng bản ghi đã xóa
    return res.status(200).json({
      message: 'Xoa danh gia thanh cong',
      data: deleted,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xuất các hàm xử lý để sử dụng trong định tuyến khách sạn
module.exports = {
  getHotels,
  getHotelDetail,
  getHotelNearby,
  addReview,
  updateReview,
  deleteReview,
};
