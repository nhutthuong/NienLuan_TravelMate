import os  # Thư viện thao tác với hệ điều hành (đọc biến môi trường, kiểm tra đường dẫn tệp)
import numpy as np  # Thư viện xử lý mảng số nhiều chiều để đưa dữ liệu ảnh vào mô hình AI
from PIL import Image  # Thư viện Pillow dùng để mở, chuyển hệ màu và thay đổi kích thước ảnh
from flask import Flask, request, jsonify  # Khung web Flask để tạo API, nhận dữ liệu gửi lên và trả về JSON
from flask_cors import CORS  # Hỗ trợ bật CORS để frontend/backend ở cổng khác có thể gọi API này
from dotenv import load_dotenv  # Đọc các biến cấu hình từ tệp .env vào biến môi trường
import keras  # Thư viện Keras dùng để nạp và chạy mô hình học sâu (.keras)
import tensorflow as tf  # Nền tảng TensorFlow chạy phía dưới giúp thực thi mô hình ResNet50

# Nạp toàn bộ biến cấu hình từ tệp .env (như PORT, MODEL_PATH) nếu có
load_dotenv()

# Lưu lại hàm khởi tạo gốc của lớp Layer trong Keras trước khi ghi đè tạm thời
_original_layer_init = keras.layers.Layer.__init__
# Định nghĩa hàm khởi tạo thay thế để bỏ qua tham số quantization_config (tránh lỗi lệch phiên bản Keras khi nạp mô hình)
def _patched_layer_init(self, *args, **kwargs):
    # Loại bỏ khóa quantization_config khỏi danh sách tham số nếu tồn tại
    kwargs.pop('quantization_config', None)
    # Gọi lại hàm khởi tạo gốc với các tham số còn lại
    return _original_layer_init(self, *args, **kwargs)
# Gán hàm khởi tạo vừa viết lại vào keras.layers.Layer để áp dụng cho toàn bộ các lớp khi tải mô hình
keras.layers.Layer.__init__ = _patched_layer_init

# Khởi tạo ứng dụng web Flask
app = Flask(__name__)
# Cho phép các nguồn (domain/port) khác gửi yêu cầu HTTP đến dịch vụ AI này
CORS(app)

# Lấy cổng chạy dịch vụ từ biến môi trường PORT, nếu chưa thiết lập thì mặc định dùng cổng 5001
PORT = int(os.environ.get('PORT', 5001))
# Lấy đường dẫn tới tệp mô hình .keras từ biến môi trường MODEL_PATH, nếu không có thì dùng đường dẫn mặc định
MODEL_PATH = os.environ.get('MODEL_PATH', r'D:\MoHinh\TongHop\resnet50_final_best_model.keras')

# Bảng ánh xạ chỉ số lớp đầu ra (0 đến 9) của mô hình sang mã địa điểm trong CSDL và tên tiếng Việt tương ứng
LOCATIONS = [
    {"index": 0, "ma_dia_diem": "DD0001", "location_name": "Cần Thơ"},  # Lớp 0 tương ứng Cần Thơ
    {"index": 1, "ma_dia_diem": "DD0002", "location_name": "Đà Lạt"},  # Lớp 1 tương ứng Đà Lạt
    {"index": 2, "ma_dia_diem": "DD0003", "location_name": "Đà Nẵng"},  # Lớp 2 tương ứng Đà Nẵng
    {"index": 3, "ma_dia_diem": "DD0004", "location_name": "Hà Nội"},  # Lớp 3 tương ứng Hà Nội
    {"index": 4, "ma_dia_diem": "DD0005", "location_name": "Hội An"},  # Lớp 4 tương ứng Hội An
    {"index": 5, "ma_dia_diem": "DD0006", "location_name": "Ninh Bình"},  # Lớp 5 tương ứng Ninh Bình
    {"index": 6, "ma_dia_diem": "DD0007", "location_name": "Phan Thiết"},  # Lớp 6 tương ứng Phan Thiết
    {"index": 7, "ma_dia_diem": "DD0008", "location_name": "Phú Quốc"},  # Lớp 7 tương ứng Phú Quốc
    {"index": 8, "ma_dia_diem": "DD0009", "location_name": "Sapa"},  # Lớp 8 tương ứng Sapa
    {"index": 9, "ma_dia_diem": "DD0010", "location_name": "Vịnh Hạ Long"},  # Lớp 9 tương ứng Vịnh Hạ Long
]

# Biến toàn cục giữ đối tượng mô hình sau khi nạp lên RAM (ban đầu chưa nạp nên là None)
model = None

# Hàm thực hiện nạp mô hình học sâu từ ổ cứng vào bộ nhớ
def load_ai_model():
    # Khai báo sử dụng biến model toàn cục để gán lại giá trị bên trong hàm
    global model
    try:
        # Kiểm tra xem tệp mô hình có thực sự tồn tại ở đường dẫn đã cấu hình hay không
        if os.path.exists(MODEL_PATH):
            # Nạp mô hình Keras từ tệp .keras vào biến model
            model = keras.models.load_model(MODEL_PATH)
            # In thông báo ra màn hình terminal khi nạp thành công
            print(f"Model da duoc nap thanh cong tu: {MODEL_PATH}")
        else:
            # Thông báo khi không tìm thấy tệp mô hình tại đường dẫn cấu hình
            print(f"Khong tim thay file model tai: {MODEL_PATH}")
    except Exception as err:
        # Bắt và in ra chi tiết lỗi nếu quá trình nạp mô hình gặp sự cố
        print(f"Loi khi nap model: {err}")

# Gọi hàm nạp mô hình ngay khi khởi động file để sẵn sàng xử lý các yêu cầu dự đoán
load_ai_model()

# Khai báo API kiểm tra trạng thái hoạt động của dịch vụ (phương thức GET tại /health)
@app.route('/health', methods=['GET'])
def health():
    # Trả về dữ liệu JSON báo dịch vụ đang chạy và trạng thái đã nạp mô hình hay chưa, kèm mã HTTP 200
    return jsonify({
        'status': 'ok',  # Trạng thái máy chủ đang hoạt động bình thường
        'service': 'AI Service (ResNet50)',  # Tên dịch vụ AI đang chạy
        'model_loaded': model is not None  # True nếu mô hình đã nạp thành công, False nếu chưa
    }), 200

# Khai báo API nhận diện ảnh địa điểm du lịch (phương thức POST tại /api/predict)
@app.route('/api/predict', methods=['POST'])
def predict():
    # Nếu mô hình chưa được nạp thì từ chối xử lý và trả về lỗi 503 (dịch vụ tạm thời chưa sẵn sàng)
    if model is None:
        return jsonify({'error': 'Model chua duoc nap tren he thong'}), 503

    # Kiểm tra trong dữ liệu gửi lên có chứa trường tệp tin tên là 'image' hay không
    if 'image' not in request.files:
        return jsonify({'error': 'Vui long tai len file anh voi key la image'}), 400

    # Lấy đối tượng tệp ảnh từ trường 'image' trong request
    file = request.files['image']
    # Nếu không có tệp hoặc tên tệp bị rỗng thì trả về lỗi 400 (yêu cầu không hợp lệ)
    if not file or file.filename == '':
        return jsonify({'error': 'Tep anh khong hop le hoac bi rong'}), 400

    try:
        # Mở ảnh trực tiếp từ luồng dữ liệu gửi lên và chuyển sang hệ 3 kênh màu RGB (tránh lỗi với ảnh PNG có kênh trong suốt RGBA hoặc ảnh xám)
        image = Image.open(file.stream).convert('RGB')
        # Thay đổi kích thước ảnh về đúng 224x224 pixel theo đúng đầu vào chuẩn của mạng ResNet50
        image = image.resize((224, 224))

        # Chuyển ảnh thành mảng số thực float32, giữ nguyên miền giá trị 0-255 vì mô hình đã tích hợp sẵn lớp tiền xử lý bên trong
        img_array = np.array(image, dtype=np.float32)
        # Thêm chiều batch ở vị trí đầu tiên: từ (224, 224, 3) thành (1, 224, 224, 3) để khớp định dạng đầu vào của model.predict
        img_array = np.expand_dims(img_array, axis=0)

        # Chạy dự đoán với mô hình (verbose=0 để tắt thanh tiến trình in ra console) và lấy kết quả của ảnh đầu tiên [0]
        predictions = model.predict(img_array, verbose=0)[0]
        # Sắp xếp chỉ số các lớp theo xác suất tăng dần, đảo ngược lại thành giảm dần ([::-1]) rồi lấy ra 3 lớp cao nhất ([:3])
        top_indices = np.argsort(predictions)[::-1][:3]

        # Lấy chỉ số của địa điểm có xác suất cao nhất (ép về kiểu int chuẩn của Python để chuyển JSON không lỗi)
        best_index = int(top_indices[0])
        # Quy đổi xác suất cao nhất sang phần trăm (0 - 100%) và làm tròn 2 chữ số thập phân
        best_confidence = round(float(predictions[best_index]) * 100, 2)

        # Tạo danh sách chứa thông tin chi tiết của top 3 địa điểm có khả năng đúng cao nhất
        top_k = []
        # Duyệt qua từng chỉ số trong top 3 vừa tìm được
        for idx in top_indices:
            # Ép chỉ số từ kiểu số nguyên của NumPy sang kiểu int chuẩn của Python
            idx_int = int(idx)
            # Đưa thông tin tương ứng của địa điểm đó vào danh sách top_k
            top_k.append({
                'index': idx_int,  # Chỉ số lớp của mô hình
                'ma_dia_diem': LOCATIONS[idx_int]['ma_dia_diem'],  # Mã địa điểm dùng để tra cứu trong CSDL
                'location_name': LOCATIONS[idx_int]['location_name'],  # Tên địa điểm hiển thị cho người dùng
                'confidence': round(float(predictions[idx_int]) * 100, 2)  # Độ tin cậy tính theo phần trăm (%)
            })

        # Trả về kết quả nhận diện dưới dạng JSON gồm địa điểm chính xác nhất và danh sách gợi ý top 3, kèm mã HTTP 200
        return jsonify({
            'predicted_index': best_index,  # Chỉ số lớp dự đoán cao nhất
            'ma_dia_diem': LOCATIONS[best_index]['ma_dia_diem'],  # Mã địa điểm dự đoán cao nhất
            'location_name': LOCATIONS[best_index]['location_name'],  # Tên địa điểm dự đoán cao nhất
            'confidence': best_confidence,  # Độ tin cậy (%) của dự đoán cao nhất
            'top_k': top_k  # Danh sách 3 địa điểm có xác suất cao nhất
        }), 200

    except Exception as err:
        # Nếu có lỗi phát sinh khi đọc ảnh hoặc chạy dự đoán thì trả về mã lỗi 500 kèm thông báo chi tiết
        return jsonify({'error': f'Loi trong qua trinh xu ly anh: {str(err)}'}), 500

# Chỉ khởi chạy máy chủ Flask khi chạy trực tiếp tệp app.py (không chạy khi bị import từ tệp khác)
if __name__ == '__main__':
    # Lắng nghe trên mọi địa chỉ mạng (0.0.0.0) ở cổng PORT và tắt chế độ debug để tránh nạp lại mô hình 2 lần
    app.run(host='0.0.0.0', port=PORT, debug=False)
