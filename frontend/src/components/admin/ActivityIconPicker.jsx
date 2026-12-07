// Component chọn biểu tượng dạng popover (dùng Portal) cho hoạt động hoặc tiện ích
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { ACTIVITY_ICON_OPTIONS, getActivityIconMeta } from '../../utils/activityIcons';

// Hiển thị nút biểu tượng hiện tại và mở bảng chọn biểu tượng gắn trực tiếp vào document.body
const ActivityIconPicker = ({
  value = 'sparkles',
  onChange,
  compact = false,
  title = 'Chọn biểu tượng cho hoạt động',
  options = ACTIVITY_ICON_OPTIONS,
  getMeta = getActivityIconMeta,
  headerLabel = 'Chọn biểu tượng hoạt động',
}) => {
  // Trạng thái đóng/mở popover và tọa độ hiển thị tính theo viewport
  const [isOpen, setIsOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });
  // Tham chiếu DOM tới nút bấm và khung popover để tính vị trí và bắt sự kiện click ra ngoài
  const buttonRef = useRef(null);
  const popoverRef = useRef(null);

  // Lấy thông tin metadata (tên, màu sắc, component icon) của biểu tượng đang được chọn
  const currentMeta = getMeta(value);
  const CurrentIcon = currentMeta.Component;

  // Tính toán vị trí hiển thị của popover sao cho không bị tràn khỏi mép màn hình
  const updatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const popoverWidth = 288;
    const popoverHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    // Ưu tiên mở phía dưới nút bấm nếu đủ khoảng trống, ngược lại đẩy lên phía trên
    const top = spaceBelow >= popoverHeight + 12
      ? rect.bottom + 6
      : Math.max(12, rect.top - popoverHeight - 6);
    // Giới hạn tọa độ ngang nằm trong phạm vi chiều rộng cửa sổ (cách mép tối thiểu 12px)
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12
    );
    setPopoverPos({ top, left });
  };

  // Khi popover mở: cập nhật tọa độ và lắng nghe sự kiện đóng khi click ngoài, cuộn trang hoặc đổi kích thước cửa sổ
  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    // Đóng popover nếu người dùng bấm ra ngoài cả nút kích hoạt lẫn khung popover
    const handleOutsideClick = (e) => {
      if (
        buttonRef.current &&
        !buttonRef.current.contains(e.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    // Tự động đóng popover khi cuộn hoặc thay đổi kích thước cửa sổ để tránh lệch vị trí
    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    // Gỡ bỏ toàn bộ sự kiện khi đóng popover hoặc unmount component
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  return (
    <>
      {/* Nút bấm hiển thị biểu tượng hiện tại và mũi tên chuyển đổi trạng thái đóng/mở */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={`${title}: ${currentMeta.label}`}
        className={`inline-flex items-center justify-center gap-1 rounded-xl border transition-all cursor-pointer shrink-0 ${
          isOpen
            ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-400/30'
            : 'border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/40'
        } ${compact ? 'px-1.5 py-1' : 'px-2.5 py-2'}`}
      >
        <CurrentIcon className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${currentMeta.colorClass} shrink-0`} />
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Khung popover danh sách biểu tượng, render qua createPortal vào document.body để không bị che khuất bởi overflow của thẻ cha */}
      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
            className="fixed z-[80] w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 animate-fadeIn"
          >
            {/* Thanh tiêu đề popover và nhãn tên biểu tượng đang được chọn */}
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                {headerLabel}
              </span>
              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md">
                {currentMeta.label}
              </span>
            </div>
            {/* Lưới 4 cột liệt kê tất cả tùy chọn biểu tượng */}
            <div className="grid grid-cols-4 gap-1.5">
              {options.map((opt) => {
                const IconComp = opt.Component;
                const isSelected = currentMeta.key === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onChange(opt.key);
                      setIsOpen(false);
                    }}
                    title={opt.label}
                    className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400/40 shadow-2xs'
                        : 'bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <IconComp className={`w-4 h-4 ${opt.colorClass}`} />
                    <span className="text-[9px] font-semibold text-slate-600 leading-tight line-clamp-1 w-full">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default ActivityIconPicker;
