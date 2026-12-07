import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Heart, Trash2, Sparkles, ChevronRight } from 'lucide-react';

// Component thẻ hiển thị thông tin tóm tắt của một địa danh du lịch
// Hỗ trợ hiển thị huy hiệu khớp sở thích, nút yêu thích/xóa và tooltip danh sách loại hình
const DestinationCard = ({
  destination,
  matchedList = [],
  onToggleWishlist,
  onRemove,
  onNavigate,
  defaultImage = '/images/vinh_ha_long.jpg',
}) => {
  const navigate = useNavigate();

  // Chuẩn hóa các trường dữ liệu từ nhiều định dạng API (camelCase, snake_case hoặc tên tiếng Anh)
  const destId = destination.maDiaDiem || destination.id;
  const destName = destination.ten || destination.title || destination.name;
  const location = destination.tinhThanh || destination.location;
  const image = destination.anhUrl || destination.anh_url || destination.image || defaultImage;
  const desc = destination.moTa || destination.mota || destination.desc || '';
  const isFav = Boolean(destination.isFavorited || destination.is_favorited);

  // Gom danh sách loại hình du lịch về dạng mảng, mặc định là ['Khám phá'] nếu không có dữ liệu
  const categoriesList =
    Array.isArray(destination.loaiHinh) && destination.loaiHinh.length > 0
      ? destination.loaiHinh
      : Array.isArray(destination.loai_hinh) && destination.loai_hinh.length > 0
      ? destination.loai_hinh
      : destination.category
      ? [destination.category]
      : ['Khám phá'];

  // Chỉ hiển thị tối đa 2 nhãn loại hình trực tiếp trên thẻ, phần dư gom vào nút "+N" có tooltip
  const visibleCategories = categoriesList.slice(0, 2);
  const remainingCount = Math.max(0, categoriesList.length - visibleCategories.length);

  // Xử lý điều hướng sang trang chi tiết địa danh khi nhấn vào thẻ hoặc nút "Chi tiết"
  const handleCardClick = () => {
    if (onNavigate) {
      onNavigate(destId);
    } else {
      navigate(`/location/${destId}`);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 hover:-translate-y-2 hover:shadow-xl hover:border-sky-500/40 transition-all duration-300 group cursor-pointer flex flex-col h-full"
    >
      {/* Khối ảnh đại diện và các lớp phủ (huy hiệu sở thích, nút thao tác) */}
      <div className="relative h-56 sm:h-64 overflow-hidden bg-slate-100">
        {/* Ảnh địa danh, tự động chuyển về ảnh mặc định nếu tải lỗi */}
        <img
          src={image}
          alt={destName}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = defaultImage;
          }}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
        />

        {/* Huy hiệu cá nhân hóa hiển thị các sở thích trùng khớp với người dùng */}
        {matchedList.length > 0 && (
          <div className="absolute bottom-3 left-3 right-3 z-10">
            <div className="bg-slate-900/90 backdrop-blur-md text-amber-300 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-md border border-amber-300/40">
              <Sparkles size={14} className="text-amber-400 shrink-0" />
              <span className="truncate">Khớp với sở thích: {matchedList.join(', ')}</span>
            </div>
          </div>
        )}

        {/* Nút thao tác góc trên phải: ưu tiên nút Xóa (trong trang yêu thích) hoặc nút Tim (lưu/bỏ lưu) */}
        {onRemove ? (
          <button
            type="button"
            onClick={(e) => {
              // Ngăn sự kiện click lan ra thẻ cha làm điều hướng ngoài ý muốn
              e.stopPropagation();
              onRemove(destination);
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
              // Ngăn sự kiện click lan lên thẻ cha khi nhấn nút yêu thích
              e.stopPropagation();
              onToggleWishlist(e, destId);
            }}
            className={`absolute top-3 right-3 z-10 p-2.5 rounded-full backdrop-blur-sm transition-all cursor-pointer ${
              isFav
                ? 'bg-rose-50 text-rose-600 shadow-sm'
                : 'bg-black/35 hover:bg-black/55 text-white'
            }`}
            title="Lưu địa điểm yêu thích"
          >
            <Heart size={18} className={isFav ? 'fill-rose-500' : ''} />
          </button>
        ) : null}
      </div>

      {/* Phần nội dung thông tin địa danh */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
        <div>
          {/* Tên địa danh */}
          <div className="flex items-start justify-between mb-2">
            <h3 className="text-xl font-bold text-slate-900 group-hover:text-sky-600 transition-colors line-clamp-1">
              {destName}
            </h3>
          </div>
          {/* Tỉnh thành / khu vực */}
          {location && (
            <div className="flex items-center gap-1.5 text-slate-500 text-sm mb-3">
              <MapPin size={15} className="text-slate-400 shrink-0" />
              <span className="truncate">{location}</span>
            </div>
          )}
          {/* Mô tả ngắn tối đa 2 dòng */}
          {desc && (
            <p className="text-slate-600 text-sm mb-5 line-clamp-2 leading-relaxed">{desc}</p>
          )}
        </div>

        {/* Chân thẻ: danh sách thẻ loại hình (kèm tooltip xem đầy đủ) và nút Chi tiết */}
        <div className="border-t border-slate-100 pt-3.5 flex justify-between items-center mt-auto gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
            {visibleCategories.map((cat, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-medium truncate max-w-[110px]"
                title={cat}
              >
                {cat}
              </span>
            ))}

            {/* Nút hiển thị số lượng loại hình còn lại và tooltip khi di chuột vào */}
            {remainingCount > 0 && (
              <div
                className="relative group/tooltip inline-flex items-center cursor-pointer"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="px-1.5 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer transition-colors">
                  +{remainingCount}
                </span>

                {/* Tooltip hiển thị toàn bộ danh sách loại hình của địa danh khi hover */}
                <div className="absolute bottom-full left-0 mb-2 hidden group-hover/tooltip:flex flex-col z-30 p-2.5 bg-slate-900 text-white rounded-xl shadow-xl text-xs backdrop-blur-md pointer-events-none border border-slate-700 min-w-[160px] max-w-[240px]">
                  <span className="text-[10px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">
                    Tất cả loại hình ({categoriesList.length}):
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {categoriesList.map((cat, idx) => (
                      <span
                        key={idx}
                        className="bg-white/15 px-1.5 py-0.5 rounded text-[11px] font-medium text-white"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                  <div className="w-2 h-2 bg-slate-900 rotate-45 absolute -bottom-1 left-2.5 border-r border-b border-slate-700" />
                </div>
              </div>
            )}
          </div>

          {/* Nút chuyển đến trang chi tiết địa danh */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCardClick();
            }}
            className="text-sky-600 hover:text-sky-700 font-bold text-xs sm:text-sm flex items-center gap-0.5 shrink-0 cursor-pointer ml-auto group-hover:translate-x-0.5 transition-transform"
          >
            <span>Chi tiết</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

// Dùng React.memo để hạn chế re-render khi props của thẻ không thay đổi
export default React.memo(DestinationCard);

