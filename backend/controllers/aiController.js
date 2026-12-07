// Controller xử lý nhận diện địa điểm từ hình ảnh bằng AI, kết hợp gợi ý du lịch và lưu lịch sử tìm kiếm
const path = require('path');
const fs = require('fs');
const aiService = require('../services/aiService');
const locationModel = require('../models/locationModel');
const hotelModel = require('../models/hotelModel');
const attractionModel = require('../models/attractionModel');
const interactionModel = require('../models/interactionModel');
const { historyDir } = require('../middleware/uploadMiddleware');

/**
 * Nhận ảnh tải lên từ người dùng, gọi dịch vụ AI dự đoán địa điểm,
 * đồng thời truy vấn thông tin chi tiết, khách sạn/điểm tham quan gợi ý
 * và lưu lịch sử tìm kiếm nếu người dùng đã đăng nhập.
 */
const predict = async (req, res) => {
  try {
    // Kiểm tra tệp ảnh tải lên và dữ liệu nhị phân (buffer) trong bộ nhớ
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'Vui long tai len tep anh hop le de nhan dien' });
    }

    // Gửi buffer ảnh và tên tệp gốc sang dịch vụ AI để nhận diện địa điểm
    const aiResult = await aiService.predictImage(req.file.buffer, req.file.originalname);
    // Lấy mã người dùng hiện tại nếu đã đăng nhập (khách vãng lai sẽ là null)
    const currentUserId = req.user ? req.user.maNguoiDung : null;

    // Trích xuất danh sách mã địa điểm từ mảng dự đoán topK (loại bỏ giá trị rỗng)
    const topKIds = (aiResult.topK || []).map((k) => k.maDiaDiem).filter(Boolean);
    // Truy vấn song song bằng Promise.all để tối ưu thời gian phản hồi:
    // 1. Chi tiết địa điểm được dự đoán cao nhất
    // 2. Tối đa 6 khách sạn gợi ý tại địa điểm đó
    // 3. Tối đa 6 điểm tham quan gợi ý tại địa điểm đó
    // 4. Thông tin chi tiết của toàn bộ địa điểm trong danh sách topK
    const [location, suggestedHotels, suggestedAttractions, topKDetails] = await Promise.all([
      locationModel.getById(aiResult.maDiaDiem, currentUserId),
      hotelModel.getSuggestedHotels(aiResult.maDiaDiem, currentUserId, 6),
      attractionModel.getSuggestedAttractions(aiResult.maDiaDiem, currentUserId, 6),
      locationModel.getMultipleByIds(topKIds),
    ]);

    // Tạo Map ánh xạ maDiaDiem -> thông tin chi tiết để tra cứu nhanh với độ phức tạp O(1)
    const detailsMap = new Map((topKDetails || []).map((d) => [d.maDiaDiem, d]));

    // Bổ sung thông tin chi tiết từ cơ sở dữ liệu vào từng kết quả trong danh sách topK
    const enrichedTopK = (aiResult.topK || []).map((k, idx) => {
      const detail = detailsMap.get(k.maDiaDiem) || {};
      // Ưu tiên tên chuẩn trong CSDL, dự phòng tên trả về từ mô hình AI
      const locName = detail.ten || k.locationName;
      return {
        index: idx,
        maDiaDiem: k.maDiaDiem,
        ten: locName,
        locationName: locName,
        tinhThanh: detail.tinhThanh || '',
        danhHieu: detail.danhHieu || '',
        anhUrl: detail.anhUrl || '',
        confidence: k.confidence,
      };
    });

    // Khởi tạo đường dẫn ảnh đã lưu trên máy chủ (chỉ có giá trị khi lưu lịch sử thành công)
    let anhTaiLenUrl = null;

    // Khởi tạo bản ghi lịch sử tìm kiếm và lấy ghi chú tùy chọn từ nội dung yêu cầu
    let savedRecord = null;
    const ghiChu = req.body?.ghiChu || null;

    // Nếu người dùng đã đăng nhập, lưu ảnh tải lên vào ổ đĩa và ghi nhận lịch sử tìm kiếm vào CSDL
    if (currentUserId) {
      try {
        // Lấy phần mở rộng tệp gốc (mặc định .jpg nếu không có) và tạo tên tệp duy nhất
        const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
        const filename = `${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`;
        const targetPath = path.join(historyDir, filename);
        // Ghi dữ liệu ảnh từ bộ nhớ xuống thư mục lưu trữ lịch sử
        await fs.promises.writeFile(targetPath, req.file.buffer);
        anhTaiLenUrl = `/uploads/history/${filename}`;

        // Lưu thông tin phiên nhận diện vào bảng lịch sử tìm kiếm
        savedRecord = await interactionModel.saveSearchHistory(
          currentUserId,
          aiResult.maDiaDiem,
          anhTaiLenUrl,
          aiResult.confidence,
          enrichedTopK,
          ghiChu
        );
      } catch (saveErr) {
        // Ghi nhận lỗi lưu lịch sử nhưng không làm gián đoạn việc trả kết quả nhận diện cho người dùng
        console.error('Loi khi luu lich su tim kiem:', saveErr.message);
      }
    }

    // Trả về kết quả nhận diện đầy đủ kèm thông tin địa điểm và các danh sách gợi ý
    return res.status(200).json({
      prediction: {
        maLSTimKiem: savedRecord ? savedRecord.malstimkiem : null,
        maDiaDiem: aiResult.maDiaDiem,
        tenDiaDiem: aiResult.locationName,
        doTinCay: aiResult.confidence,
        lowConfidence: aiResult.lowConfidence,
        topK: enrichedTopK,
        anhTaiLenUrl,
        ghiChu,
      },
      location,
      suggestedHotels,
      suggestedAttractions,
    });
  } catch (err) {
    // Bắt lỗi tổng quát trong quá trình xử lý nhận diện và trả về mã lỗi 500
    return res.status(500).json({ message: err.message || 'Loi xu ly nhan dien hinh anh' });
  }
};

// Xuất hàm xử lý để gắn vào tuyến đường (route) AI
module.exports = {
  predict,
};

