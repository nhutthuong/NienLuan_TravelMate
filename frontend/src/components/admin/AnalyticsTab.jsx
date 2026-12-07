// Tab thống kê phân bố lượt nhận diện địa danh bằng mô hình AI ResNet50
import React from 'react';

// Dữ liệu thống kê dự phòng khi hệ thống chưa có số liệu lượt quét thực tế từ API
const DEFAULT_ANALYTICS_DATA = [
  { name: 'Vịnh Hạ Long', percentage: 24, count: 356 },
  { name: 'Tràng An (Ninh Bình)', percentage: 18, count: 267 },
  { name: 'Phố Cổ Hội An', percentage: 16, count: 237 },
  { name: 'Cầu Vàng (Đà Nẵng)', percentage: 14, count: 207 },
  { name: 'Đỉnh Fansipan', percentage: 10, count: 148 },
  { name: 'Phú Quốc', percentage: 8, count: 118 },
  { name: 'Các địa danh khác (Cần Thơ, Hà Nội, Mũi Né, Đà Lạt)', percentage: 10, count: 149 }
];

const AnalyticsTab = ({ stats = null }) => {
  // Khởi tạo dữ liệu hiển thị bằng bộ mẫu mặc định
  let analyticsData = DEFAULT_ANALYTICS_DATA;
  let totalScansLabel = '1.482 lượt quét AI';

  // Nếu có dữ liệu thống kê thực từ API, tính lại phần trăm phân bố cho từng địa danh
  if (stats && Array.isArray(stats.locationScans) && stats.locationScans.length > 0 && stats.totalScans > 0) {
    const totalScans = stats.totalScans;
    totalScansLabel = `${new Intl.NumberFormat('vi-VN').format(totalScans)} lượt quét AI`;
    analyticsData = stats.locationScans.map((item) => ({
      name: item.ten,
      count: item.count,
      percentage: totalScans > 0 ? Math.round((item.count / totalScans) * 100) : 0,
    }));
  } else if (stats && typeof stats.totalScans === 'number') {
    // Trường hợp chỉ có tổng số lượt quét mà chưa có danh sách chi tiết theo địa danh
    totalScansLabel = `${new Intl.NumberFormat('vi-VN').format(stats.totalScans || 1482)} lượt quét AI`;
  }

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm">
      {/* Tiêu đề khu vực biểu đồ và nhãn hiển thị tổng số lượt quét */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-lg font-bold font-heading text-slate-800">
            Phân Bố Nhận Diện 10 Danh Thắng ResNet50
          </h3>
          <p className="text-xs text-slate-500">
            Tổng hợp từ các lượt người dùng tải ảnh phong cảnh lên hệ thống
          </p>
        </div>
        <span className="px-3 py-1 bg-sky-50 text-sky-700 border border-sky-100 text-xs font-bold rounded-full">
          {totalScansLabel}
        </span>
      </div>

      {/* Danh sách thanh tiến trình thể hiện số lượt và tỷ lệ phần trăm từng địa danh */}
      <div className="space-y-4">
        {analyticsData.map((item, index) => (
          <div key={index} className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>{item.name}</span>
              <span>{item.count} lượt ({item.percentage}%)</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200/60">
              <div
                className="bg-gradient-to-r from-sky-500 to-cyan-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${item.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AnalyticsTab;
