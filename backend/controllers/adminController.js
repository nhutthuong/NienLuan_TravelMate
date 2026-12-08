// Controller quản trị hệ thống: xử lý thống kê, quản lý người dùng,
// CRUD địa điểm/điểm tham quan/khách sạn, kiểm duyệt đánh giá,
// quản lý danh mục tiện nghi/hoạt động và xử lý tệp hình ảnh.
const path = require('path');
const fs = require('fs');
const userModel = require('../models/userModel');
const locationModel = require('../models/locationModel');
const attractionModel = require('../models/attractionModel');
const hotelModel = require('../models/hotelModel');
const interactionModel = require('../models/interactionModel');
// Các tiện ích xóa từng file ảnh địa danh và dọn dẹp toàn bộ ảnh không còn được tham chiếu
const { deleteLocationImageFile, cleanupAllUnusedLocationImages } = require('../utils/locationStorage');

// 1. Thống kê tổng quan cho trang bảng điều khiển quản trị
const getStats = async (req, res) => {
  try {
    // Truy vấn các số liệu tổng hợp (người dùng, địa điểm, đánh giá, v.v.) từ model
    const stats = await userModel.getAdminStats();
    return res.status(200).json(stats);
  } catch (err) {
    // Bắt lỗi ngoài ý muốn từ cơ sở dữ liệu hoặc máy chủ
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 2. Quản lý người dùng
// Lấy danh sách người dùng có hỗ trợ tìm kiếm, lọc theo trạng thái và phân trang
const getUsers = async (req, res) => {
  try {
    // Đọc các tham số lọc và phân trang từ query string
    const { search, trangThai, page, limit } = req.query;
    // Chuẩn hóa giá trị mặc định và ép kiểu số nguyên cho page, limit trước khi truy vấn
    const result = await userModel.getAllUsers({
      search: search || '',
      trangThai: trangThai || '',
      page: parseInt(page || '1', 10),
      limit: parseInt(limit || '50', 10),
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật trạng thái tài khoản người dùng (Active hoặc Banned)
const updateUserStatus = async (req, res) => {
  try {
    // Lấy mã người dùng cần cập nhật từ URL params và trạng thái mới từ body
    const { id } = req.params;
    const { trangThai } = req.body;

    // Kiểm tra trạng thái gửi lên phải thuộc tập giá trị cho phép
    if (!['Active', 'Banned'].includes(trangThai)) {
      return res.status(400).json({ message: 'Trang thai khong hop le (phai la Active hoac Banned)' });
    }

    // Ngăn quản trị viên tự khóa hoặc thay đổi trạng thái chính tài khoản của mình
    if (id === req.user.maNguoiDung) {
      return res.status(403).json({ message: 'Khong duoc khoa chinh minh' });
    }

    // Kiểm tra người dùng mục tiêu có tồn tại trong hệ thống hay không
    const targetUser = await userModel.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'Nguoi dung khong ton tai' });
    }

    // Bảo vệ các tài khoản có vai trò Admin khác khỏi bị khóa
    if (targetUser.vaitro === 'Admin') {
      return res.status(403).json({ message: 'Khong the khoa tai khoan cua Quan tri vien khac' });
    }

    // Thực hiện cập nhật trạng thái trong cơ sở dữ liệu và trả về kết quả
    const updatedUser = await userModel.updateStatus(id, trangThai);
    return res.status(200).json({
      message: 'Cap nhat trang thai tai khoan thanh cong',
      user: updatedUser,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 3. CRUD Địa điểm
// Tạo mới một địa điểm cùng danh sách mã loại hình du lịch đi kèm
const createLocation = async (req, res) => {
  try {
    // Tách riêng mảng mã loại hình và phần dữ liệu chính của địa điểm
    const { maLoaiHinhList, ...data } = req.body;
    // Kiểm tra các trường bắt buộc trước khi lưu vào cơ sở dữ liệu
    if (!data.ten || !data.ten.trim() || !data.tinhThanh || !data.anhUrl) {
      return res.status(400).json({ message: 'Ten, tinh thanh va anhUrl la bat buoc' });
    }
    data.ten = data.ten.trim();

    // Chặn thêm địa danh bị trùng tên đã có trong CSDL
    const duplicateLoc = await locationModel.findByDuplicateName(data.ten);
    if (duplicateLoc) {
      return res.status(409).json({
        message: `Địa danh "${duplicateLoc.ten}" đã tồn tại trong cơ sở dữ liệu.`,
      });
    }

    // Gọi model tạo địa điểm mới (nếu không truyền maLoaiHinhList thì dùng mảng rỗng)
    const newLoc = await locationModel.createLocation(data, maLoaiHinhList || []);
    return res.status(201).json({ message: 'Tao dia diem thanh cong', data: newLoc });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật thông tin địa điểm và tự động dọn file ảnh cũ nếu ảnh đại diện bị thay đổi
const updateLocation = async (req, res) => {
  try {
    const { id } = req.params;
    const { maLoaiHinhList, ...data } = req.body;

    // Lấy thông tin địa danh cũ trước khi cập nhật để kiểm tra tồn tại và lưu lại đường dẫn ảnh cũ
    const oldLoc = await locationModel.getById(id);
    if (!oldLoc) {
      return res.status(404).json({ message: 'Khong tim thay dia diem can cap nhat' });
    }
    const oldImageUrl = oldLoc.anhUrl;

    // Kiểm tra trùng tên địa danh với các bản ghi khác khi người dùng đổi tên
    if (data.ten !== undefined) {
      data.ten = String(data.ten).trim();
      if (!data.ten) {
        return res.status(400).json({ message: 'Tên địa danh không được để trống.' });
      }
      const duplicateLoc = await locationModel.findByDuplicateName(data.ten, id);
      if (duplicateLoc) {
        return res.status(409).json({
          message: `Tên địa danh "${duplicateLoc.ten}" đã tồn tại trong cơ sở dữ liệu.`,
        });
      }
    }

    // Cập nhật thông tin địa điểm và liên kết loại hình trong cơ sở dữ liệu
    const updated = await locationModel.updateLocation(id, data, maLoaiHinhList);
    if (!updated) {
      return res.status(404).json({ message: 'Khong tim thay dia diem can cap nhat' });
    }

    // Nếu ảnh thay đổi, kiểm tra và xóa file ảnh cũ khi không còn địa danh nào khác sử dụng
    if (oldImageUrl && data.anhUrl && oldImageUrl !== data.anhUrl) {
      await deleteLocationImageFile(oldImageUrl);
    }

    return res.status(200).json({ message: 'Cap nhat dia diem thanh cong', data: updated });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa một địa điểm và xử lý dọn ảnh cũ cũng như các lỗi ràng buộc dữ liệu
const deleteLocation = async (req, res) => {
  try {
    const { id } = req.params;

    // Lấy thông tin địa danh trước khi xóa để ghi nhận đường dẫn ảnh cần dọn dẹp
    const locToDelete = await locationModel.getById(id);
    const oldImageUrl = locToDelete?.anhUrl;

    // Thực hiện xóa bản ghi địa điểm trong cơ sở dữ liệu
    const deleted = await locationModel.deleteLocation(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay dia diem can xoa' });
    }

    // Nếu xóa thành công, kiểm tra và xóa file ảnh nếu không còn địa danh nào sử dụng
    if (oldImageUrl) {
      await deleteLocationImageFile(oldImageUrl);
    }

    return res.status(200).json({ message: 'Xoa dia diem thanh cong' });
  } catch (err) {
    // Trường hợp địa điểm đang gắn với mô hình AI nên không cho phép xóa
    if (err.statusCode === 409 || (err.message && err.message.includes('mo hinh AI'))) {
      return res.status(409).json({ message: 'Khong the xoa dia diem gan voi mo hinh AI' });
    }
    // Mã lỗi PostgreSQL 23503: vi phạm ràng buộc khóa ngoại (còn khách sạn hoặc điểm tham quan liên quan)
    if (err.code === '23503') {
      return res.status(409).json({ message: 'Khong the xoa vi co du lieu khach san/diem tham quan lien quan' });
    }
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 4. CRUD Điểm tham quan
// Tạo mới điểm tham quan kèm danh sách loại hình, hoạt động và thư viện ảnh/media
const createAttraction = async (req, res) => {
  try {
    // Tách các danh sách quan hệ ra khỏi thông tin cơ bản của điểm tham quan
    const { maLoaiHinhList, hoatDongList, mediaList, ...data } = req.body;
    // Bắt buộc phải có mã địa điểm cha và tên điểm tham quan
    if (!data.maDiaDiem || !data.ten || !data.ten.trim()) {
      return res.status(400).json({ message: 'Ma dia diem va ten diem tham quan la bat buoc' });
    }
    data.ten = data.ten.trim();

    // Chặn thêm điểm check-in bị trùng tên trong cùng một địa danh
    const duplicateAtt = await attractionModel.findByDuplicateNameInLocation(data.ten, data.maDiaDiem);
    if (duplicateAtt) {
      return res.status(409).json({
        message: `Điểm check-in "${duplicateAtt.ten}" đã tồn tại tại địa danh này.`,
      });
    }

    // Gọi model lưu điểm tham quan và các bảng liên kết liên quan
    const newAtt = await attractionModel.createAttraction(data, maLoaiHinhList || [], hoatDongList || [], mediaList || []);
    return res.status(201).json({ message: 'Tao diem tham quan thanh cong', data: newAtt });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật thông tin điểm tham quan và xóa các file media cũ không còn nằm trong danh sách mới
const updateAttraction = async (req, res) => {
  try {
    const { id } = req.params;
    const { maLoaiHinhList, hoatDongList, mediaList, ...data } = req.body;

    // Lấy danh sách URL media cũ trước khi cập nhật để kiểm tra tồn tại và đối chiếu sau đó
    const oldAtt = await attractionModel.getById(id);
    if (!oldAtt) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan can cap nhat' });
    }
    const oldMediaUrls = (oldAtt.media || []).map((m) => m.url).filter(Boolean);

    // Kiểm tra trùng tên điểm check-in trong cùng địa danh đích (trừ chính bản ghi đang sửa)
    if (data.ten !== undefined) {
      data.ten = String(data.ten).trim();
      if (!data.ten) {
        return res.status(400).json({ message: 'Tên điểm check-in không được để trống.' });
      }
    }
    const targetAttName = data.ten !== undefined ? data.ten : oldAtt.ten;
    const targetAttLocationId = data.maDiaDiem !== undefined ? data.maDiaDiem : oldAtt.maDiaDiem;
    const duplicateAtt = await attractionModel.findByDuplicateNameInLocation(
      targetAttName,
      targetAttLocationId,
      id
    );
    if (duplicateAtt) {
      return res.status(409).json({
        message: `Điểm check-in "${duplicateAtt.ten}" đã tồn tại tại địa danh này.`,
      });
    }

    // Thực hiện cập nhật dữ liệu điểm tham quan
    const updated = await attractionModel.updateAttraction(id, data, maLoaiHinhList, hoatDongList, mediaList);
    if (!updated) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan can cap nhat' });
    }

    // Gom các URL media mới vào Set để tra cứu nhanh, sau đó xóa các file cũ đã bị gỡ bỏ
    const newMediaUrls = new Set((updated?.media || []).map((m) => m.url).filter(Boolean));
    for (const oldUrl of oldMediaUrls) {
      if (!newMediaUrls.has(oldUrl)) {
        await deleteLocationImageFile(oldUrl);
      }
    }

    return res.status(200).json({ message: 'Cap nhat diem tham quan thanh cong', data: updated });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa điểm tham quan và dọn dẹp các tệp media gắn với điểm tham quan đó
const deleteAttraction = async (req, res) => {
  try {
    const { id } = req.params;
    // Lấy trước danh sách URL ảnh của điểm tham quan để xóa file sau khi xóa bản ghi DB
    const oldAtt = await attractionModel.getById(id);
    const oldMediaUrls = (oldAtt?.media || []).map((m) => m.url);

    // Thực hiện xóa điểm tham quan trong cơ sở dữ liệu
    const deleted = await attractionModel.deleteAttraction(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay diem tham quan can xoa' });
    }

    // Lần lượt xóa các file ảnh cũ không còn sử dụng
    for (const url of oldMediaUrls) {
      if (url) await deleteLocationImageFile(url);
    }

    return res.status(200).json({ message: 'Xoa diem tham quan thanh cong' });
  } catch (err) {
    // Mã lỗi 23503: không thể xóa do vẫn còn bản ghi ở bảng khác tham chiếu tới
    if (err.code === '23503') {
      return res.status(409).json({ message: 'Khong the xoa vi co du lieu lien quan' });
    }
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 5. CRUD Khách sạn
// Tạo mới khách sạn kèm danh sách loại hình, tiện nghi và ảnh/media
const createHotel = async (req, res) => {
  try {
    // Tách các mảng liên kết và thông tin chính của khách sạn
    const { maLoaiHinhList, tienNghiList, mediaList, ...data } = req.body;
    // Kiểm tra mã địa điểm và tên khách sạn là hai trường bắt buộc
    if (!data.maDiaDiem || !data.ten || !data.ten.trim()) {
      return res.status(400).json({ message: 'Ma dia diem va ten khach san la bat buoc' });
    }
    data.ten = data.ten.trim();

    // Chặn thêm khách sạn bị trùng tên trong cùng một địa danh
    const duplicateHotel = await hotelModel.findByDuplicateNameInLocation(data.ten, data.maDiaDiem);
    if (duplicateHotel) {
      return res.status(409).json({
        message: `Khách sạn "${duplicateHotel.ten}" đã tồn tại tại địa danh này.`,
      });
    }

    // Gọi model tạo bản ghi khách sạn và các liên kết đi kèm
    const newHot = await hotelModel.createHotel(data, maLoaiHinhList || [], tienNghiList || [], mediaList || []);
    return res.status(201).json({ message: 'Tao khach san thanh cong', data: newHot });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật thông tin khách sạn và các danh sách liên kết
const updateHotel = async (req, res) => {
  try {
    const { id } = req.params;
    const { maLoaiHinhList, tienNghiList, mediaList, ...data } = req.body;

    // Kiểm tra khách sạn cần sửa có tồn tại không và chặn trùng tên trong cùng địa danh đích
    const oldHot = await hotelModel.getById(id);
    if (!oldHot) {
      return res.status(404).json({ message: 'Khong tim thay khach san can cap nhat' });
    }
    if (data.ten !== undefined) {
      data.ten = String(data.ten).trim();
      if (!data.ten) {
        return res.status(400).json({ message: 'Tên khách sạn không được để trống.' });
      }
    }
    const targetHotelName = data.ten !== undefined ? data.ten : oldHot.ten;
    const targetHotelLocationId = data.maDiaDiem !== undefined ? data.maDiaDiem : oldHot.maDiaDiem;
    const duplicateHotel = await hotelModel.findByDuplicateNameInLocation(
      targetHotelName,
      targetHotelLocationId,
      id
    );
    if (duplicateHotel) {
      return res.status(409).json({
        message: `Khách sạn "${duplicateHotel.ten}" đã tồn tại tại địa danh này.`,
      });
    }

    // Cập nhật thông tin khách sạn theo mã id
    const updated = await hotelModel.updateHotel(id, data, maLoaiHinhList, tienNghiList, mediaList);
    if (!updated) {
      return res.status(404).json({ message: 'Khong tim thay khach san can cap nhat' });
    }
    return res.status(200).json({ message: 'Cap nhat khach san thanh cong', data: updated });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa khách sạn khỏi hệ thống
const deleteHotel = async (req, res) => {
  try {
    const { id } = req.params;
    // Thực hiện xóa khách sạn theo mã id
    const deleted = await hotelModel.deleteHotel(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay khach san can xoa' });
    }
    return res.status(200).json({ message: 'Xoa khach san thanh cong' });
  } catch (err) {
    // Báo lỗi xung đột 409 nếu có dữ liệu liên quan đang tham chiếu khóa ngoại
    if (err.code === '23503') {
      return res.status(409).json({ message: 'Khong the xoa vi co du lieu lien quan' });
    }
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 6. Kiểm duyệt & Quản lý Đánh giá
// Lấy danh sách đánh giá theo bộ lọc loại đối tượng, trạng thái, số sao, từ khóa và phân trang
const getReviews = async (req, res) => {
  try {
    const { type, status, rating, search, page, limit } = req.query;
    // Áp dụng giá trị mặc định 'all' cho các bộ lọc và chuyển page/limit sang số nguyên
    const result = await interactionModel.getAllReviews({
      type: type || 'all',
      status: status || 'all',
      rating: rating || 'all',
      search: search || '',
      page: parseInt(page || '1', 10),
      limit: parseInt(limit || '20', 10),
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật trạng thái kiểm duyệt của một đánh giá (Approved hoặc Flagged)
const updateReviewStatus = async (req, res) => {
  try {
    // type xác định bảng đánh giá (ví dụ khách sạn/điểm tham quan), id là mã đánh giá
    const { type, id } = req.params;
    const { status } = req.body;

    // Kiểm tra trạng thái kiểm duyệt chỉ chấp nhận Approved hoặc Flagged
    if (!['Approved', 'Flagged'].includes(status)) {
      return res.status(400).json({ message: 'Trang thai danh gia phai la Approved hoac Flagged' });
    }

    // Cập nhật trạng thái đánh giá trong cơ sở dữ liệu
    const updated = await interactionModel.updateReviewStatus(type, id, status);
    if (!updated) {
      return res.status(404).json({ message: 'Khong tim thay ban ghi danh gia' });
    }

    return res.status(200).json({
      message: 'Cap nhat trang thai danh gia thanh cong',
      data: updated,
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa vĩnh viễn một bản ghi đánh giá theo loại và mã
const deleteReview = async (req, res) => {
  try {
    const { type, id } = req.params;
    const deleted = await interactionModel.deleteReview(type, id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay ban ghi danh gia can xoa' });
    }
    return res.status(200).json({ message: 'Xoa ban ghi danh gia thanh cong' });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 7. Danh mục Tiện nghi & Hoạt động
// Thêm mới một tiện nghi khách sạn
const createAmenity = async (req, res) => {
  try {
    const { ten, icon } = req.body;
    // Kiểm tra tên tiện nghi không được bỏ trống hoặc chỉ chứa khoảng trắng
    if (!ten || !ten.trim()) {
      return res.status(400).json({ message: 'Ten tien nghi la bat buoc' });
    }
    // Loại bỏ khoảng trắng thừa ở hai đầu tên trước khi lưu
    const item = await locationModel.createAmenity({ ten: ten.trim(), icon });
    return res.status(201).json({ message: 'Tao tien nghi thanh cong', data: item });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật tên hoặc biểu tượng của một tiện nghi
const updateAmenity = async (req, res) => {
  try {
    const { id } = req.params;
    const { ten, icon } = req.body;
    const item = await locationModel.updateAmenity(id, { ten, icon });
    if (!item) {
      return res.status(404).json({ message: 'Khong tim thay tien nghi can cap nhat' });
    }
    return res.status(200).json({ message: 'Cap nhat tien nghi thanh cong', data: item });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa một tiện nghi nếu không còn khách sạn nào đang sử dụng
const deleteAmenity = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await locationModel.deleteAmenity(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay tien nghi can xoa' });
    }
    return res.status(200).json({ message: 'Xoa tien nghi thanh cong' });
  } catch (err) {
    // Bắt lỗi khóa ngoại 23503 khi tiện nghi đang được gắn với ít nhất một khách sạn
    if (err.code === '23503') {
      return res.status(409).json({ message: 'Khong the xoa tien nghi dang duoc su dung boi khach san' });
    }
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Thêm mới một hoạt động cho điểm tham quan
const createActivity = async (req, res) => {
  try {
    const { ten, icon } = req.body;
    // Kiểm tra tên hoạt động bắt buộc và không được toàn khoảng trắng
    if (!ten || !ten.trim()) {
      return res.status(400).json({ message: 'Ten hoat dong la bat buoc' });
    }
    const item = await locationModel.createActivity({ ten: ten.trim(), icon });
    return res.status(201).json({ message: 'Tao hoat dong thanh cong', data: item });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Cập nhật thông tin một hoạt động
const updateActivity = async (req, res) => {
  try {
    const { id } = req.params;
    const { ten, icon } = req.body;
    const item = await locationModel.updateActivity(id, { ten, icon });
    if (!item) {
      return res.status(404).json({ message: 'Khong tim thay hoat dong can cap nhat' });
    }
    return res.status(200).json({ message: 'Cap nhat hoat dong thanh cong', data: item });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xóa một hoạt động nếu chưa được gắn vào điểm tham quan nào
const deleteActivity = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await locationModel.deleteActivity(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Khong tim thay hoat dong can xoa' });
    }
    return res.status(200).json({ message: 'Xoa hoat dong thanh cong' });
  } catch (err) {
    // Bắt lỗi khóa ngoại 23503 khi hoạt động đang được sử dụng bởi điểm tham quan
    if (err.code === '23503') {
      return res.status(409).json({ message: 'Khong the xoa hoat dong dang duoc su dung boi diem tham quan' });
    }
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 8. Tải lên ảnh media chung (ảnh khách sạn, điểm tham quan...)
const uploadImage = async (req, res) => {
  try {
    // Kiểm tra middleware upload (multer) đã nhận và lưu tệp thành công chưa
    if (!req.file) {
      return res.status(400).json({ message: 'Vui long tai len tep anh' });
    }
    // Tạo đường dẫn tương đối để frontend hiển thị ảnh
    const url = `/uploads/media/${req.file.filename}`;
    return res.status(200).json({ url });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 9. Tải lên ảnh riêng cho Địa danh (lưu vào public/images để Vite phục vụ trực tiếp)
const uploadLocationImage = async (req, res) => {
  try {
    // Đảm bảo request có đính kèm tệp ảnh hợp lệ
    if (!req.file) {
      return res.status(400).json({ message: 'Vui long tai len tep anh' });
    }
    const filename = req.file.filename;
    const url = `/images/${filename}`;

    // Đồng bộ bản sao tệp ảnh sang thư mục dist/images nếu bản build frontend đã tồn tại
    const distDir = path.resolve(__dirname, '../../frontend/dist/images');
    if (fs.existsSync(distDir)) {
      try {
        fs.copyFileSync(req.file.path, path.join(distDir, filename));
      } catch (copyErr) {
        // Chỉ ghi cảnh báo nếu sao chép sang dist thất bại để không làm gián đoạn phản hồi tải ảnh chính
        console.warn('[Upload Location Image] Khong the sao chep sang dist:', copyErr.message);
      }
    }

    return res.status(200).json({
      url,
      filename,
      message: 'Tai anh dia danh len thanh cong'
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// 10. Dọn dẹp toàn bộ ảnh địa danh không còn được bản ghi nào sử dụng
const cleanupLocationImages = async (req, res) => {
  try {
    // Quét và xóa các tệp ảnh mồ côi trên ổ đĩa, trả về số lượng tệp đã dọn
    const deletedCount = await cleanupAllUnusedLocationImages();
    return res.status(200).json({
      message: `Da don dep ${deletedCount} anh dia danh khong con su dung`,
      deletedCount
    });
  } catch (err) {
    return res.status(500).json({ message: `Loi may chu: ${err.message}` });
  }
};

// Xuất toàn bộ các hàm xử lý để gắn vào các route quản trị
module.exports = {
  getStats,
  getUsers,
  updateUserStatus,
  createLocation,
  updateLocation,
  deleteLocation,
  createAttraction,
  updateAttraction,
  deleteAttraction,
  createHotel,
  updateHotel,
  deleteHotel,
  getReviews,
  updateReviewStatus,
  deleteReview,
  createAmenity,
  updateAmenity,
  deleteAmenity,
  createActivity,
  updateActivity,
  deleteActivity,
  uploadImage,
  uploadLocationImage,
  cleanupLocationImages,
};
