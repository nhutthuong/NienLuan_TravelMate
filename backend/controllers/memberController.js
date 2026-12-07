// Controller quản lý các tương tác cá nhân của thành viên: danh sách yêu thích (wishlist) và lịch sử tìm kiếm AI
const interactionModel = require('../models/interactionModel');

/**
 * Lấy toàn bộ danh sách mục yêu thích (địa điểm, điểm tham quan, khách sạn) của người dùng hiện tại.
 */
const getWishlist = async (req, res) => {
  try {
    // Lấy mã người dùng từ thông tin phiên đã được middleware xác thực giải mã
    const currentUserId = req.user.maNguoiDung;
    // Truy vấn danh sách yêu thích của người dùng từ CSDL
    const wishlist = await interactionModel.getWishlist(currentUserId);
    return res.status(200).json(wishlist);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Bật hoặc tắt trạng thái yêu thích cho một địa điểm, điểm tham quan hoặc khách sạn.
 * Nếu mục chưa có trong wishlist sẽ thêm mới; nếu đã có sẽ gỡ bỏ.
 */
const toggleWishlist = async (req, res) => {
  try {
    // Lấy mã người dùng hiện tại và mã đối tượng cần thay đổi trạng thái yêu thích từ body
    const currentUserId = req.user.maNguoiDung;
    const { maDiaDiem, maDiemTQ, maKhachSan } = req.body;

    // Kiểm tra yêu cầu phải truyền ít nhất một trong ba mã đối tượng hợp lệ
    if (!maDiaDiem && !maDiemTQ && !maKhachSan) {
      return res.status(400).json({
        message: 'Vui long truyen maDiaDiem, maDiemTQ hoac maKhachSan de thay doi trang thai yeu thich',
      });
    }

    // Thực hiện chuyển đổi trạng thái yêu thích trong CSDL (hỗ trợ thêm maYeuThich nếu client gửi kèm)
    const result = await interactionModel.toggleWishlist(currentUserId, {
      maDiaDiem: maDiaDiem || null,
      maDiemTQ: maDiemTQ || null,
      maKhachSan: maKhachSan || null,
      maYeuThich: req.body.maYeuThich || null,
    });

    // Trả về trạng thái yêu thích mới cho client
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Xóa trực tiếp một mục khỏi danh sách yêu thích của người dùng hiện tại.
 */
const removeWishlist = async (req, res) => {
  try {
    // Lấy mã người dùng và các khóa định danh mục cần xóa từ body
    const currentUserId = req.user.maNguoiDung;
    const { maDiaDiem, maDiemTQ, maKhachSan, maYeuThich } = req.body;

    // Bắt buộc phải có ít nhất một thông tin định danh mục cần xóa
    if (!maDiaDiem && !maDiemTQ && !maKhachSan && !maYeuThich) {
      return res.status(400).json({
        message: 'Vui long truyen thong tin muc can xoa khoi danh sach yeu thich',
      });
    }

    // Gọi model xóa mục tương ứng khỏi wishlist của người dùng
    const result = await interactionModel.removeFromWishlist(currentUserId, {
      maDiaDiem: maDiaDiem || null,
      maDiemTQ: maDiemTQ || null,
      maKhachSan: maKhachSan || null,
      maYeuThich: maYeuThich || null,
    });

    // Trả về kết quả sau khi xóa
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Lấy danh sách lịch sử nhận diện/tìm kiếm hình ảnh của người dùng hiện tại có hỗ trợ phân trang.
 */
const getHistory = async (req, res) => {
  try {
    // Lấy mã người dùng hiện tại và các tham số phân trang (mặc định 100 bản ghi, trang 1)
    const currentUserId = req.user.maNguoiDung;
    const limit = parseInt(req.query.limit || '100', 10);
    const page = parseInt(req.query.page || '1', 10);
    // Tính vị trí bản ghi bắt đầu (offset) tương ứng với trang hiện tại
    const offset = (page - 1) * limit;

    // Truy vấn lịch sử tìm kiếm theo phân trang và trả về cho client
    const history = await interactionModel.getSearchHistory(currentUserId, limit, offset);
    return res.status(200).json(history);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Xóa một bản ghi lịch sử tìm kiếm theo mã và dọn tệp ảnh tải lên tương ứng trên máy chủ.
 */
const deleteHistory = async (req, res) => {
  try {
    // Lấy mã người dùng hiện tại và mã bản ghi lịch sử cần xóa từ URL
    const currentUserId = req.user.maNguoiDung;
    const { id } = req.params;

    // Xóa bản ghi trong CSDL kèm kiểm tra đúng chủ sở hữu là người dùng hiện tại
    const deletedRecord = await interactionModel.deleteSearchHistory(id, currentUserId);
    // Trả về 404 nếu bản ghi không tồn tại hoặc không thuộc quyền sở hữu của người dùng
    if (!deletedRecord) {
      return res.status(404).json({ message: 'Khong tim thay ban ghi lich su hoac khong co quyen xoa' });
    }

    // Nếu bản ghi có lưu ảnh tải lên trên ổ đĩa, tiến hành xóa tệp ảnh vật lý để tránh tồn đọng tệp rác
    if (deletedRecord.anh_tailen_url) {
      await interactionModel.deleteHistoryImageFile(deletedRecord.anh_tailen_url);
    }

    return res.status(200).json({ message: 'Xoa ban ghi lich su thanh cong' });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Xóa toàn bộ lịch sử tìm kiếm của người dùng hiện tại và dọn dẹp các tệp ảnh mồ côi trên máy chủ.
 */
const clearHistory = async (req, res) => {
  try {
    // Lấy mã người dùng hiện tại
    const currentUserId = req.user.maNguoiDung;

    // Xóa tất cả bản ghi lịch sử thuộc về người dùng này trong CSDL
    const deletedRecords = await interactionModel.clearAllSearchHistory(currentUserId);
    // Quét và xóa các tệp ảnh lịch sử không còn được bản ghi nào trong CSDL tham chiếu
    await interactionModel.cleanOrphanedHistoryImages();

    // Trả về thông báo thành công cùng tổng số bản ghi đã xóa
    return res.status(200).json({
      message: 'Xoa toan bo lich su tim kiem thanh cong',
      deletedCount: deletedRecords.length,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

/**
 * Cập nhật ghi chú cá nhân cho một bản ghi lịch sử tìm kiếm của người dùng hiện tại.
 */
const updateHistoryNote = async (req, res) => {
  try {
    // Lấy mã người dùng, mã bản ghi lịch sử từ URL và nội dung ghi chú từ body
    const currentUserId = req.user.maNguoiDung;
    const { id } = req.params;
    const { ghiChu } = req.body;

    // Chuẩn hóa ghi chú (cắt khoảng trắng thừa nếu là chuỗi, ngược lại lưu null) và cập nhật trong CSDL
    const updated = await interactionModel.updateSearchHistoryNote(
      id,
      currentUserId,
      typeof ghiChu === 'string' ? ghiChu.trim() : null
    );

    // Trả về 404 nếu không tìm thấy bản ghi lịch sử hoặc người dùng không có quyền chỉnh sửa
    if (!updated) {
      return res.status(404).json({ message: 'Khong tim thay ban ghi lich su hoac khong co quyen cap nhat' });
    }

    // Trả về mã bản ghi và nội dung ghi chú sau khi cập nhật thành công
    return res.status(200).json({
      message: 'Cap nhat ghi chu thanh cong',
      maLSTimKiem: updated.malstimkiem,
      ghiChu: updated.ghichu,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xuất các hàm xử lý tương tác thành viên để gắn vào định tuyến member
module.exports = {
  getWishlist,
  toggleWishlist,
  removeWishlist,
  getHistory,
  deleteHistory,
  clearHistory,
  updateHistoryNote,
};

