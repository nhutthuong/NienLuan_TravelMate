import React from 'react';
import { createPortal } from 'react-dom';
import { Scale, X, Trash2, ArrowRight, Plus, AlertCircle } from 'lucide-react';

// Định dạng giá phòng rút gọn kèm hậu tố "đ", trả về "Liên hệ" nếu chưa có giá hợp lệ
const formatPriceShort = (price) => {
  if (!price || Number(price) <= 0) return 'Liên hệ';
  return `${new Intl.NumberFormat('vi-VN').format(price)}đ`;
};

// Thanh công cụ nổi ở cạnh dưới màn hình hiển thị các khách sạn đang được chọn để so sánh
const HotelCompareBar = ({
  compareList = [],
  maxCompare = 3,
  isModalOpen = false,
  isPickerOpen = false,
  limitNotice = '',
  onRemove,
  onClear,
  onOpenCompare,
  onOpenPicker,
}) => {
  // Ẩn thanh so sánh khi chưa chọn khách sạn nào hoặc khi modal so sánh/chọn thêm đang mở
  if (compareList.length === 0 || isModalOpen || isPickerOpen) return null;

  // Số ô trống còn lại có thể thêm khách sạn và điều kiện tối thiểu (>= 2) để mở bảng so sánh
  const emptySlots = Math.max(0, maxCompare - compareList.length);
  const canCompare = compareList.length >= 2;

  const content = (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-5xl pointer-events-none">
      <div className="pointer-events-auto flex flex-col gap-2">
        {/* Thông báo nhanh khi người dùng chọn vượt quá giới hạn số khách sạn cho phép */}
        {limitNotice && (
          <div className="self-center inline-flex items-center gap-2 bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-2 rounded-full shadow-lg border border-slate-700">
            <AlertCircle size={15} className="text-amber-400 shrink-0" />
            <span>{limitNotice}</span>
          </div>
        )}

        {/* Khung chính của thanh so sánh nổi */}
        <div className="bg-white/95 backdrop-blur-md border border-sky-200 rounded-2xl shadow-[0_12px_36px_rgba(2,132,199,0.18)] p-3 sm:p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            {/* Danh sách các ô khách sạn đã chọn cùng các ô trống gợi ý chọn thêm */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {compareList.map((hotel) => (
                <div
                  key={hotel.maKhachSan}
                  className="flex items-center gap-2.5 bg-sky-50/70 border border-sky-200/80 rounded-xl p-2 pr-2.5 min-w-0"
                >
                  {/* Ảnh thu nhỏ của khách sạn kèm ảnh mặc định khi tải lỗi */}
                  <img
                    src={hotel.anhDaiDien || '/images/vinh_ha_long.jpg'}
                    alt={hotel.ten}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/vinh_ha_long.jpg';
                    }}
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white shadow-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-800 truncate leading-snug">
                      {hotel.ten}
                    </p>
                    <p className="text-xs font-semibold text-sky-700 truncate">
                      {formatPriceShort(hotel.giaThamKhao)}
                      {hotel.giaThamKhao > 0 && (
                        <span className="text-slate-400 font-normal"> {hotel.donViTinh || '/đêm'}</span>
                      )}
                    </p>
                  </div>
                  {/* Nút bỏ từng khách sạn khỏi danh sách so sánh */}
                  <button
                    type="button"
                    onClick={() => onRemove(hotel.maKhachSan)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                    title="Bỏ khỏi danh sách so sánh"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}

              {/* Các ô trống nét đứt trên màn hình từ sm trở lên để mở hộp thoại chọn thêm khách sạn */}
              {Array.from({ length: emptySlots }).map((_, idx) => (
                <button
                  key={`empty-${idx}`}
                  type="button"
                  onClick={onOpenPicker}
                  className="hidden sm:flex items-center justify-center gap-1.5 border border-dashed border-slate-300 hover:border-sky-400 bg-slate-50/70 hover:bg-sky-50/70 rounded-xl p-2 text-xs font-semibold text-slate-500 hover:text-sky-700 min-h-[60px] transition-colors cursor-pointer"
                  title="Chọn thêm khách sạn vào bảng so sánh"
                >
                  <Plus size={14} className="shrink-0" />
                  <span>Chọn thêm khách sạn</span>
                </button>
              ))}
            </div>

            {/* Nhóm nút thao tác: Chọn thêm (mobile), Xóa tất cả và Mở bảng so sánh */}
            <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
              {/* Nút chọn thêm gọn dành riêng cho màn hình di động */}
              {emptySlots > 0 && onOpenPicker && (
                <button
                  type="button"
                  onClick={onOpenPicker}
                  className="sm:hidden inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Chọn thêm</span>
                </button>
              )}

              {/* Nút xóa toàn bộ khách sạn đang chọn */}
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 size={15} />
                <span>Xóa tất cả</span>
              </button>

              {/* Nút mở modal so sánh chi tiết (chỉ bật khi đã chọn từ 2 khách sạn trở lên) */}
              <button
                type="button"
                onClick={onOpenCompare}
                disabled={!canCompare}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm ${
                  canCompare
                    ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sky-600/20'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
                title={canCompare ? 'Mở bảng so sánh chi tiết' : 'Chọn ít nhất 2 khách sạn để so sánh'}
              >
                <Scale size={16} />
                <span>
                  So sánh ngay ({compareList.length}/{maxCompare})
                </span>
                {canCompare && <ArrowRight size={15} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Render trực tiếp vào document.body bằng Portal để không bị ảnh hưởng bởi overflow hay z-index của phần tử cha
  return createPortal(content, document.body);
};

export default HotelCompareBar;
