// Dịch vụ giao tiếp với máy chủ AI (Flask) để nhận diện địa danh từ hình ảnh
const axios = require('axios');
const FormData = require('form-data');

// Lấy địa chỉ URL của dịch vụ AI từ biến môi trường, mặc định chạy cục bộ ở cổng 5001
const getAiServiceUrl = () => process.env.AI_SERVICE_URL || 'http://localhost:5001';
// Lấy ngưỡng độ tin cậy tối thiểu (tính theo phần trăm, mặc định 50%) để đánh dấu kết quả dự đoán có độ tin cậy thấp hay không
const getConfidenceThreshold = () => parseFloat(process.env.AI_CONFIDENCE_THRESHOLD || '50');

/**
 * Gửi dữ liệu ảnh (Buffer) sang dịch vụ AI để nhận diện địa danh.
 * @param {Buffer} imageBuffer - Dữ liệu nhị phân của tệp ảnh người dùng tải lên
 * @param {string} originalFilename - Tên tệp gốc (mặc định là 'upload.jpg')
 * @returns {Promise<Object>} Kết quả nhận diện đã được chuẩn hóa sang camelCase
 */
const predictImage = async (imageBuffer, originalFilename = 'upload.jpg') => {
  // Kiểm tra dữ liệu ảnh đầu vào; nếu rỗng thì ném lỗi ngay để tránh gửi yêu cầu vô nghĩa
  if (!imageBuffer) {
    throw new Error('Du lieu tep anh khong ton tai');
  }

  // Đóng gói dữ liệu ảnh vào đối tượng FormData theo định dạng multipart/form-data
  const formData = new FormData();
  formData.append('image', imageBuffer, {
    filename: originalFilename,
    contentType: 'image/jpeg',
  });

  // Xác định địa chỉ endpoint của dịch vụ AI
  const aiUrl = getAiServiceUrl();

  try {
    // Gửi yêu cầu POST kèm ảnh sang API /api/predict của dịch vụ AI, giới hạn thời gian chờ 15 giây
    const response = await axios.post(`${aiUrl}/api/predict`, formData, {
      headers: {
        // Bổ sung đầy đủ header multipart (kèm boundary) do thư viện form-data sinh ra
        ...formData.getHeaders(),
      },
      timeout: 15000,
    });

    // Trích xuất dữ liệu JSON trả về từ mô hình AI
    const data = response.data;
    // Lấy ngưỡng độ tin cậy cấu hình hiện tại
    const threshold = getConfidenceThreshold();
    // Ép kiểu độ tin cậy sang số thực; nếu thiếu trường confidence thì mặc định là 0
    const confidence = parseFloat(data.confidence || 0);

    // Chuẩn hóa các trường snake_case từ phía Python/Flask sang camelCase cho backend Node.js
    return {
      predictedIndex: data.predicted_index,
      maDiaDiem: data.ma_dia_diem,
      locationName: data.location_name,
      confidence,
      // Ánh xạ danh sách top-K kết quả dự đoán cao nhất (nếu không có thì trả về mảng rỗng)
      topK: (data.top_k || []).map((item) => ({
        index: item.index,
        maDiaDiem: item.ma_dia_diem,
        locationName: item.location_name,
        confidence: item.confidence,
      })),
      // Gắn cờ lowConfidence = true nếu độ tin cậy nhỏ hơn ngưỡng cho phép để frontend cảnh báo người dùng
      lowConfidence: confidence < threshold,
    };
  } catch (err) {
    // Nhánh 1: Dịch vụ AI vẫn phản hồi HTTP nhưng trả về thông báo lỗi nghiệp vụ trong response.data.error
    if (err.response && err.response.data && err.response.data.error) {
      throw new Error(`Dich vu AI bao loi: ${err.response.data.error}`);
    }
    // Nhánh 2: Không thể mở kết nối TCP (dịch vụ Flask chưa khởi chạy hoặc sai cổng)
    if (err.code === 'ECONNREFUSED') {
      throw new Error('Khong the ket noi den dich vu AI. Vui long kiem tra lai tien trinh Flask tren cong 5001');
    }
    // Nhánh 3: Các lỗi mạng hoặc lỗi ngoại lệ khác (ví dụ: timeout, lỗi giải mã phản hồi)
    throw new Error(`Loi khi goi dich vu nhan dien AI: ${err.message}`);
  }
};

/**
 * Kiểm tra trạng thái hoạt động (health check) của dịch vụ AI.
 * @returns {Promise<Object>} Dữ liệu trạng thái từ /health hoặc đối tượng báo lỗi nếu không kết nối được
 */
const checkAiHealth = async () => {
  // Lấy URL dịch vụ AI hiện tại
  const aiUrl = getAiServiceUrl();
  try {
    // Gọi GET /health với thời gian chờ ngắn (5 giây) để kiểm tra máy chủ AI còn sống hay không
    const res = await axios.get(`${aiUrl}/health`, { timeout: 5000 });
    return res.data;
  } catch (err) {
    // Không ném ngoại lệ mà trả về trạng thái lỗi để endpoint kiểm tra hệ thống xử lý mềm dẻo
    return {
      status: 'error',
      message: err.message,
    };
  }
};

// Xuất các hàm dịch vụ AI để các controller sử dụng
module.exports = {
  predictImage,
  checkAiHealth,
};

