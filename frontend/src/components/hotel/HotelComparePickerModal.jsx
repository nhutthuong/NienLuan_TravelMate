import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Search,
  MapPin,
  Star,
  Check,
  Plus,
  Scale,
  ArrowRight,
  Loader2,
  Building2,
} from 'lucide-react';
import api from '../../services/api';

// Định dạng giá phòng rút gọn kèm hậu tố "đ", trả về "Liên hệ" nếu chưa có giá hợp lệ
const formatPriceShort = (price) => {
  if (!price || Number(price) <= 0) return 'Liên hệ';
  return `${new Intl.NumberFormat('vi-VN').format(price)}đ`;
};

// Hộp thoại cho phép tìm kiếm và chọn nhanh thêm khách sạn vào danh sách so sánh
const HotelComparePickerModal = ({
  isOpen = false,
  compareList = [],
  maxCompare = 3,
  isCompared,
  onToggleCompare,
  onOpenCompare,
  onClose,
}) => {
  // Danh sách toàn bộ khách sạn tải từ API, trạng thái tải và từ khóa tìm kiếm trong hộp thoại
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Khóa cuộn trang nền và cho phép nhấn phím Escape để đóng hộp thoại
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Chỉ tải danh sách khách sạn một lần khi hộp thoại được mở lần đầu
  useEffect(() => {
    if (!isOpen || hotels.length > 0) return undefined;
    let active = true;
    setLoading(true);
    api.hotels
      .getAll()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.hotels || [];
        setHotels(list);
      })
      .catch((err) => {
        console.error('Loi khi tai danh sach khach san de so sanh:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, hotels.length]);

  // Tập hợp các địa danh / tỉnh thành của những khách sạn đã chọn để ưu tiên gợi ý cùng khu vực
  const preferredDestinations = useMemo(() => {
    const set = new Set();
    compareList.forEach((h) => {
      if (h.tenDiaDiem) set.add(h.tenDiaDiem.trim().toLowerCase());
      if (h.tinhThanh) set.add(h.tinhThanh.trim().toLowerCase());
    });
    return set;
  }, [compareList]);

  // Lọc khách sạn theo từ khóa và sắp xếp theo thứ tự ưu tiên: đã chọn -> cùng điểm đến -> điểm đánh giá cao
  const filteredHotels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = hotels.filter((h) => {
      if (!q) return true;
      const name = (h.ten || '').toLowerCase();
      const dest = (h.tenDiaDiem || '').toLowerCase();
      const prov = (h.tinhThanh || '').toLowerCase();
      const addr = (h.diaChi || '').toLowerCase();
      return name.includes(q) || dest.includes(q) || prov.includes(q) || addr.includes(q);
    });

    return [...list].sort((a, b) => {
      const aId = a.maKhachSan || a.makhachsan;
      const bId = b.maKhachSan || b.makhachsan;
      // 1. Đưa các khách sạn đã được chọn lên đầu danh sách
      const aSelected = isCompared(aId) ? 1 : 0;
      const bSelected = isCompared(bId) ? 1 : 0;
      if (aSelected !== bSelected) return bSelected - aSelected;

      // 2. Tiếp theo ưu tiên các khách sạn cùng địa danh hoặc tỉnh thành
      const aSameDest =
        preferredDestinations.has((a.tenDiaDiem || '').trim().toLowerCase()) ||
        preferredDestinations.has((a.tinhThanh || '').trim().toLowerCase())
          ? 1
          : 0;
      const bSameDest =
        preferredDestinations.has((b.tenDiaDiem || '').trim().toLowerCase()) ||
        preferredDestinations.has((b.tinhThanh || '').trim().toLowerCase())
          ? 1
          : 0;
      if (aSameDest !== bSameDest) return bSameDest - aSameDest;

      // 3. Cuối cùng sắp xếp theo điểm đánh giá giảm dần
      return (Number(b.diemDanhGia) || 0) - (Number(a.diemDanhGia) || 0);
    });
  }, [hotels, search, isCompared, preferredDestinations]);

  if (!isOpen) return null;

  // Kiểm tra đã đủ số lượng tối đa hay chưa và đã đủ tối thiểu 2 khách sạn để so sánh chưa
  const isFull = compareList.length >= maxCompare;
  const canCompare = compareList.length >= 2;

  const content = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Chọn khách sạn để so sánh"
    >
      <div
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[86vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Phần đầu hộp thoại hiển thị tiêu đề, số lượng đã chọn và nút đóng */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Scale size={18} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Chọn thêm khách sạn để so sánh
              </h3>
              <p className="text-xs text-slate-500">
                Đã chọn {compareList.length}/{maxCompare} khách sạn (ưu tiên hiển thị cùng điểm đến)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Ô nhập từ khóa tìm kiếm nhanh khách sạn trong hộp thoại */}
        <div className="px-5 sm:px-6 py-3 border-b border-slate-100 bg-white shrink-0">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên khách sạn, địa danh hoặc tỉnh thành..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none text-sm text-slate-800 transition-all"
            />
          </div>
        </div>

        {/* Danh sách khách sạn có thể cuộn để chọn hoặc bỏ chọn so sánh */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Loader2 size={28} className="text-sky-600 animate-spin mb-2" />
              <p className="text-sm font-medium">Đang tải danh sách khách sạn...</p>
            </div>
          ) : filteredHotels.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
              <Building2 size={32} className="text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">Không tìm thấy khách sạn phù hợp</p>
              <p className="text-xs text-slate-400 mt-1">Hãy thử nhập từ khóa khác.</p>
            </div>
          ) : (
            filteredHotels.map((hotel) => {
              const id = hotel.maKhachSan || hotel.makhachsan;
              const selected = isCompared(id);
              // Vô hiệu hóa các mục chưa chọn khi danh sách so sánh đã đủ số lượng tối đa
              const disabled = !selected && isFull;
              const isSameDestination =
                preferredDestinations.size > 0 &&
                (preferredDestinations.has((hotel.tenDiaDiem || '').trim().toLowerCase()) ||
                  preferredDestinations.has((hotel.tinhThanh || '').trim().toLowerCase()));

              return (
                <div
                  key={id}
                  onClick={() => !disabled && onToggleCompare(hotel)}
                  className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${
                    selected
                      ? 'bg-sky-50/80 border-sky-400 shadow-xs cursor-pointer'
                      : disabled
                      ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                      : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-slate-50/70 cursor-pointer'
                  }`}
                >
                  {/* Ảnh đại diện thu nhỏ của khách sạn */}
                  <img
                    src={hotel.anhDaiDien || '/images/vinh_ha_long.jpg'}
                    alt={hotel.ten}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/vinh_ha_long.jpg';
                    }}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-100"
                  />

                  {/* Thông tin tóm tắt: tên, nhãn cùng điểm đến, vị trí, điểm đánh giá và giá */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {hotel.ten}
                      </h4>
                      {isSameDestination && !selected && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                          Cùng điểm đến
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                      {(hotel.tenDiaDiem || hotel.tinhThanh) && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                          <MapPin size={12} className="text-sky-600 shrink-0" />
                          <span className="truncate">{hotel.tenDiaDiem || hotel.tinhThanh}</span>
                        </span>
                      )}
                      {hotel.diemDanhGia > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Star size={12} className="fill-amber-400 text-amber-400" />
                          {Number(hotel.diemDanhGia).toFixed(1)}
                        </span>
                      )}
                      <span className="font-bold text-sky-700">
                        {formatPriceShort(hotel.giaThamKhao)}
                        {hotel.giaThamKhao > 0 && (
                          <span className="font-normal text-slate-400"> {hotel.donViTinh || '/đêm'}</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Nút chọn hoặc bỏ chọn khách sạn */}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!disabled) onToggleCompare(hotel);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                      selected
                        ? 'bg-sky-600 text-white hover:bg-sky-700 cursor-pointer'
                        : disabled
                        ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        : 'bg-sky-50 text-sky-700 hover:bg-sky-600 hover:text-white border border-sky-200 cursor-pointer'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check size={14} />
                        <span>Đã chọn</span>
                      </>
                    ) : (
                      <>
                        <Plus size={14} />
                        <span>Chọn</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Chân hộp thoại hiển thị tổng số đã chọn cùng nút Đóng và So sánh ngay */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs sm:text-sm font-semibold text-slate-600">
            Đã chọn <strong className="text-sky-700">{compareList.length}/{maxCompare}</strong> khách sạn
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!canCompare}
              onClick={onOpenCompare}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                canCompare
                  ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Scale size={15} />
              <span>So sánh ngay</span>
              {canCompare && <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Render hộp thoại ra document.body bằng Portal để hiển thị đè lên toàn bộ giao diện
  return createPortal(content, document.body);
};

export default HotelComparePickerModal;
