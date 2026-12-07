import React from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Star,
  MapPin,
  ExternalLink,
  Heart,
  Scale,
  Check,
} from 'lucide-react';

// Phần đầu trang chi tiết dịch vụ: đường dẫn quay lại, tên, điểm đánh giá, địa chỉ và các nút thao tác nhanh
const ServiceHeader = ({
  data,
  isHotel,
  averageRating,
  reviewsCount,
  isFavorited,
  wishlistLoading,
  onToggleWishlist,
  onDirections,
  isCompared = false,
  onToggleCompare,
}) => {
  return (
    <>
      {/* Liên kết quay lại trang danh thắng tương ứng hoặc quay về trang Khám phá */}
      <div className="mb-4">
        <Link
          to={data.maDiaDiem ? `/location/${data.maDiaDiem}` : '/explore'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:text-sky-800 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Quay lại {data.tenDiaDiem ? `danh thắng ${data.tenDiaDiem}` : 'Khám phá'}</span>
        </Link>
      </div>

      {/* Khu vực tiêu đề chính: thông tin tổng quan bên trái và cụm nút hành động bên phải */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            {/* Nhãn phân loại dịch vụ: cơ sở lưu trú hoặc điểm tham quan */}
            <span
              className={`px-3 py-1 text-xs font-bold rounded-full uppercase tracking-wider ${
                isHotel
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-sky-100 text-sky-800'
              }`}
            >
              {isHotel ? 'Cơ sở lưu trú & Khách sạn nghỉ dưỡng' : 'Điểm tham quan & Khám phá'}
            </span>

            {/* Thanh 5 sao tô màu theo tỷ lệ phần trăm điểm đánh giá và tổng lượt nhận xét */}
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                // Khách sạn hiển thị theo hạng sao, điểm tham quan hiển thị theo điểm đánh giá trung bình
                const ratingScore = isHotel ? data.soSao : data.diemDanhGia || 5;
                // Tính tỷ lệ phần trăm tô vàng của từng ngôi sao (giới hạn trong khoảng 0% - 100%)
                const fillPercent = Math.max(0, Math.min(100, (ratingScore - star + 1) * 100));
                return (
                  <div key={star} className="relative w-4 h-4">
                    <Star className="w-4 h-4 text-gray-200 fill-gray-200 absolute top-0 left-0" />
                    <div
                      className="overflow-hidden absolute top-0 left-0 h-4"
                      style={{ width: `${fillPercent}%` }}
                    >
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    </div>
                  </div>
                );
              })}
              <span className="text-xs font-bold text-gray-700 ml-1">
                {averageRating} / 5.0
              </span>
              <span className="text-xs text-gray-400">
                ({reviewsCount} đánh giá)
              </span>
            </div>
          </div>

          {/* Tên chính của khách sạn hoặc điểm tham quan */}
          <h1 className="text-2xl sm:text-4xl font-extrabold text-gray-900 leading-tight mb-2">
            {data.ten}
          </h1>

          {/* Địa chỉ chi tiết, tọa độ GPS (nếu có) và nút mở chỉ đường trên bản đồ */}
          <p className="text-gray-600 text-sm flex flex-wrap items-center gap-1.5">
            <MapPin className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{data.diaChi}</span>
            {data.tenDiaDiem && <span>- {data.tenDiaDiem}</span>}
            {data.tinhThanh && <span>, {data.tinhThanh}</span>}
            {data.viDo && data.kinhDo && (
              <span className="font-mono text-xs text-sky-700 bg-sky-50 border border-sky-100 px-2 py-0.5 rounded-md">
                GPS: {Number(data.viDo).toFixed(4)}°, {Number(data.kinhDo).toFixed(4)}°
              </span>
            )}
            <button
              onClick={onDirections}
              className="ml-2 text-sky-600 hover:text-sky-700 font-semibold underline underline-offset-2 flex items-center gap-1 cursor-pointer"
            >
              <span>Xem trên bản đồ</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </p>
        </div>

        {/* Cụm nút thao tác nhanh: thêm vào bảng so sánh và lưu vào danh sách yêu thích */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Nút bật/tắt so sánh chỉ áp dụng cho dịch vụ khách sạn */}
          {isHotel && onToggleCompare && (
            <button
              type="button"
              onClick={onToggleCompare}
              className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition border cursor-pointer ${
                isCompared
                  ? 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600'
                  : 'bg-white hover:bg-sky-50 text-sky-700 border-sky-200'
              }`}
              title={isCompared ? 'Bỏ khỏi danh sách so sánh' : 'Thêm khách sạn này vào bảng so sánh'}
            >
              {isCompared ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
              <span>{isCompared ? 'Đã chọn so sánh' : 'So sánh'}</span>
            </button>
          )}

          {/* Nút lưu hoặc bỏ lưu dịch vụ khỏi danh sách yêu thích (vô hiệu hóa khi đang gửi yêu cầu) */}
          <button
            onClick={onToggleWishlist}
            disabled={wishlistLoading}
            className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition border cursor-pointer ${
              isFavorited
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
            }`}
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isFavorited ? 'fill-rose-500 text-rose-500' : 'text-gray-500'
              }`}
            />
            <span>{isFavorited ? 'Đã lưu yêu thích' : 'Lưu lại'}</span>
          </button>
        </div>
      </div>
    </>
  );
};

export default ServiceHeader;

