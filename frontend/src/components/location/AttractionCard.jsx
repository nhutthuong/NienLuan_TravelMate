import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Ticket, Star, Heart, Sparkles, ChevronRight, Trash2, MapPin } from 'lucide-react';

// Thẻ hiển thị thông tin tóm tắt của một điểm tham quan, hỗ trợ chế độ gọn (isCompact)
const AttractionCard = ({
  spot,
  matchedList = [],
  onToggleWishlist,
  onRemove,
  onNavigate,
  defaultImage = '/images/vinh_ha_long.jpg',
  isCompact = false,
}) => {
  const navigate = useNavigate();

  // Chuẩn hóa các trường dữ liệu từ nhiều định dạng API khác nhau (camelCase và snake_case)
  const spotId = spot.maDiemTQ || spot.madiemtq;
  const spotImg = spot.anhDaiDien || spot.anh_dai_dien || defaultImage;
  const spotName = spot.ten || spot.name;
  const destinationName =
    spot.tenDiaDiem || spot.ten_dia_diem || spot.tinhThanh || spot.tinhthanh || spot.location;
  const highlight = spot.diemNoiBat || spot.diemnoibat || spot.moTa;
  const rating = parseFloat(spot.diemDanhGia || spot.diem_danh_gia || 5.0).toFixed(1);
  const reviewCount = spot.soDanhGia || spot.so_danh_gia || 0;
  const ticket = spot.giaVe || spot.giave || 'Miễn phí';
  const hours = spot.gioMoCua || spot.giomocua || 'Mở cửa cả ngày';
  const isFav = Boolean(spot.isFavorited || spot.is_favorited);
  const categories = Array.isArray(spot.loaiHinh) ? spot.loaiHinh : [];

  // Điều hướng tới trang chi tiết điểm tham quan (ưu tiên callback tùy chỉnh nếu có)
  const handleCardClick = () => {
    if (onNavigate) {
      onNavigate(spotId);
    } else {
      navigate(`/service/attraction/${spotId}`);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className={`bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 hover:-translate-y-1 hover:shadow-xl hover:border-sky-500/40 transition-all duration-300 group cursor-pointer flex flex-col ${
        isCompact ? 'h-full' : ''
      }`}
    >
      {/* Khu vực ảnh đại diện và các huy hiệu nổi phía trên */}
      <div className={`relative overflow-hidden bg-slate-100 ${isCompact ? 'h-48' : 'h-56'}`}>
        <img
          src={spotImg}
          alt={spotName}
          onError={(e) => {
            // Chuyển sang ảnh mặc định nếu ảnh gốc tải thất bại
            e.currentTarget.onerror = null;
            e.currentTarget.src = defaultImage;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Huy hiệu tên địa danh hoặc tỉnh thành */}
        {destinationName && (
          <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-sky-900 text-xs sm:text-sm font-bold px-3 py-1 rounded-lg shadow-sm flex items-center gap-1.5 z-10">
            <MapPin size={13} className="text-sky-700" />
            <span>{destinationName}</span>
          </div>
        )}

        {/* Huy hiệu hiển thị các sở thích trùng khớp với người dùng */}
        {matchedList && matchedList.length > 0 && (
          <div className="absolute top-12 left-3 z-10 max-w-[85%]">
            <div className="bg-slate-900/90 backdrop-blur-md text-amber-300 text-xs font-semibold px-3 py-1.5 rounded-xl shadow-md border border-amber-300/40 flex items-center gap-1.5">
              <Sparkles size={14} className="text-amber-400 shrink-0" />
              <span className="truncate">Khớp với sở thích: {matchedList.join(', ')}</span>
            </div>
          </div>
        )}

        {/* Nút thao tác góc trên phải: xóa khỏi danh sách hoặc lưu/bỏ lưu yêu thích */}
        {onRemove ? (
          <button
            type="button"
            onClick={(e) => {
              // Ngăn sự kiện click lan ra thẻ cha gây chuyển trang
              e.stopPropagation();
              onRemove(spot);
            }}
            className="absolute top-3 right-3 z-10 p-2.5 rounded-full bg-white/95 hover:bg-rose-500 text-rose-500 hover:text-white shadow-sm backdrop-blur-sm transition-all cursor-pointer"
            title="Xóa khỏi danh sách yêu thích"
          >
            <Trash2 size={17} />
          </button>
        ) : onToggleWishlist ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(e, spotId);
            }}
            className={`absolute top-3 right-3 z-10 p-2.5 rounded-full backdrop-blur-sm transition-all cursor-pointer ${
              isFav
                ? 'bg-rose-50 text-rose-600 shadow-sm'
                : 'bg-black/35 hover:bg-black/55 text-white'
            }`}
            title="Lưu điểm tham quan"
          >
            <Heart size={18} className={isFav ? 'fill-rose-500' : ''} />
          </button>
        ) : null}

        {/* Huy hiệu điểm đánh giá và số lượng nhận xét */}
        <div className="absolute bottom-3 left-3 z-10">
          <span className="inline-flex items-center gap-1 bg-black/60 backdrop-blur-sm text-amber-300 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm">
            <Star size={13} className="fill-amber-300 text-amber-300" />
            <span>{rating}</span>
            {reviewCount > 0 && <span className="text-slate-300 text-[11px] font-normal">({reviewCount})</span>}
          </span>
        </div>
      </div>

      {/* Phần nội dung thông tin chi tiết của điểm tham quan */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Danh sách thẻ loại hình du lịch (hiển thị tối đa 2 thẻ đầu tiên) */}
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {categories.slice(0, 2).map((cat, i) => (
                <span
                  key={i}
                  className="bg-sky-50 text-sky-700 font-semibold px-2 py-0.5 rounded-md text-[11px]"
                >
                  {cat}
                </span>
              ))}
              {categories.length > 2 && (
                <span className="bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md text-[11px]">
                  +{categories.length - 2}
                </span>
              )}
            </div>
          )}

          {/* Tên điểm tham quan */}
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 group-hover:text-sky-700 transition-colors line-clamp-1 mb-1.5">
            {spotName}
          </h3>

          {/* Điểm nổi bật hoặc mô tả ngắn */}
          {highlight && (
            <p className="text-slate-500 text-xs sm:text-sm line-clamp-2 leading-relaxed mb-3">
              {highlight}
            </p>
          )}

          {/* Danh sách tối đa 3 hoạt động, trải nghiệm nổi bật */}
          {Array.isArray(spot.hoatDong) && spot.hoatDong.length > 0 && (
            <div className="mb-3">
              <div className="flex flex-wrap gap-1.5">
                {spot.hoatDong.slice(0, 3).map((act, aIdx) => {
                  const actName = typeof act === 'string' ? act : act?.ten || '';
                  const actNote = typeof act === 'object' ? act?.ghiChu : '';
                  return (
                    <span
                      key={aIdx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/70 text-[11px] font-medium"
                      title={actNote ? `${actName}: ${actNote}` : actName}
                    >
                      <Sparkles size={10} className="text-amber-500 shrink-0" />
                      <span className="truncate max-w-[140px]">{actName}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Phần chân thẻ: giờ mở cửa, giá vé và nút xem chi tiết */}
        <div className="border-t border-slate-100 pt-3 space-y-2 mt-auto text-xs">
          {/* Thông tin giờ mở cửa */}
          <div className="flex items-center justify-between gap-2 text-slate-600">
            <span className="flex items-center gap-1.5 text-slate-400 whitespace-nowrap shrink-0">
              <Clock size={13} />
              <span>Giờ mở cửa</span>
            </span>
            <span className="font-semibold text-slate-800 truncate text-right">{hours}</span>
          </div>

          {/* Thông tin giá vé tham quan */}
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-400 whitespace-nowrap shrink-0">
              <Ticket size={13} />
              <span>Vé tham quan</span>
            </span>
            <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md truncate text-right">
              {ticket}
            </span>
          </div>

          {/* Hàng chứa nút chuyển đến trang chi tiết */}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCardClick();
              }}
              className="text-sky-700 hover:text-sky-800 font-bold text-xs sm:text-sm flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
            >
              <span>Xem chi tiết</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Bọc React.memo để hạn chế render lại không cần thiết khi danh sách lớn
export default React.memo(AttractionCard);

