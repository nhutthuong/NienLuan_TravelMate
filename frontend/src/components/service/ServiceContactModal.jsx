import React from 'react';
import { Phone, X } from 'lucide-react';

// Hộp thoại hiển thị thông tin liên hệ tư vấn và hỗ trợ khách hàng cho dịch vụ hiện tại
const ServiceContactModal = ({ serviceName, onClose }) => {
  return (
    /* Lớp phủ nền tối phía sau modal; nhấn ra ngoài vùng hộp thoại để đóng */
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Khung nội dung modal; chặn sự kiện nổi bọt để nhấn bên trong không làm đóng hộp thoại */}
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 relative shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nút đóng modal ở góc trên bên phải */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 transition cursor-pointer p-1"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Biểu tượng điện thoại minh họa cho phần hỗ trợ */}
        <div className="w-12 h-12 bg-sky-100 text-sky-700 rounded-full flex items-center justify-center mb-4">
          <Phone className="w-6 h-6" />
        </div>

        {/* Tiêu đề và lời giới thiệu kèm tên dịch vụ đang xem */}
        <h3 className="text-xl font-bold text-gray-900 mb-2">Hỗ trợ thông tin du lịch</h3>
        <p className="text-gray-600 text-sm mb-6 leading-relaxed">
          Bạn cần giải đáp về chính sách dịch vụ, đặt vé đoàn hoặc thông tin đặt phòng tại{' '}
          <strong className="text-gray-900">{serviceName}</strong>?
        </p>

        {/* Danh sách các kênh liên hệ hỗ trợ: đường dây nóng và email tư vấn */}
        <div className="space-y-3 mb-6">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm">
            <span className="text-xs text-gray-500 block">Đường dây nóng hỗ trợ khách hàng:</span>
            <span className="font-bold text-sky-700 text-base">1900 6868 (8:00 - 21:00)</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm">
            <span className="text-xs text-gray-500 block">Email tư vấn lịch trình:</span>
            <span className="font-bold text-gray-800">support@travelmate.com</span>
          </div>
        </div>

        {/* Nút xác nhận đóng hộp thoại */}
        <button
          onClick={onClose}
          className="w-full bg-sky-600 hover:bg-sky-700 text-white font-semibold py-3 rounded-xl transition cursor-pointer"
        >
          Đã hiểu
        </button>
      </div>
    </div>
  );
};

export default ServiceContactModal;

