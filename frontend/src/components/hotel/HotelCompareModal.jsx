import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Scale,
  Star,
  MapPin,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  Minus,
  Sparkles,
  Award,
  Loader2,
  Tag,
  Building2,
  SlidersHorizontal,
} from 'lucide-react';
import api from '../../services/api';
import { renderAmenityIcon, suggestAmenityIcon } from '../../utils/amenityIcons';

// Định dạng giá tiền sang định dạng VND, trả về "Liên hệ" nếu chưa có mức giá hợp lệ
const formatCurrency = (amount) => {
  if (!amount || Number(amount) <= 0) return 'Liên hệ';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

// Chuẩn hóa danh sách tiện nghi (dạng chuỗi hoặc đối tượng) về cấu trúc thống nhất kèm key, icon và ghi chú
const normalizeAmenities = (rawList) => {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item) => {
      if (typeof item === 'string') {
        const name = item.trim();
        if (!name) return null;
        return {
          key: name.toLowerCase(),
          ten: name,
          icon: suggestAmenityIcon(name),
          ghiChu: '',
        };
      }
      if (item && typeof item === 'object') {
        const name = (item.ten || item.name || '').trim();
        if (!name) return null;
        return {
          key: name.toLowerCase(),
          ten: name,
          icon: item.icon || suggestAmenityIcon(name),
          ghiChu: item.ghiChu || item.ghichu || '',
        };
      }
      return null;
    })
    .filter(Boolean);
};

// Chuẩn hóa danh sách loại hình du lịch về mảng chuỗi tên đã loại bỏ khoảng trắng thừa
const normalizeCategories = (rawList) => {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item) => (typeof item === 'string' ? item.trim() : (item?.ten || item?.name || '').trim()))
    .filter(Boolean);
};

// Modal bảng so sánh trực quan các khách sạn theo cột: giá, hạng sao, đánh giá, địa chỉ và ma trận tiện ích
const HotelCompareModal = ({
  isOpen = false,
  hotels = [],
  onClose,
  onRemoveHotel,
}) => {
  const navigate = useNavigate();
  // Lưu cache thông tin chi tiết khách sạn tải từ API theo mã khách sạn
  const [detailedMap, setDetailedMap] = useState({});
  const [loadingDetails, setLoadingDetails] = useState(false);
  // Trạng thái lọc chỉ hiển thị các tiện ích khác nhau giữa những khách sạn đang so sánh
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  // Chuỗi khóa định danh danh sách mã khách sạn để kích hoạt effect tải bổ sung khi danh sách thay đổi
  const hotelIdsKey = useMemo(
    () => hotels.map((h) => h.maKhachSan).join(','),
    [hotels]
  );

  // Khóa cuộn trang nền và lắng nghe phím Escape để đóng modal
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

  // Tải thông tin chi tiết (tiện ích kèm icon/ghi chú, điểm đánh giá, mô tả) cho những khách sạn chưa có trong cache
  useEffect(() => {
    if (!isOpen || hotels.length === 0) return undefined;

    let active = true;
    const missingIds = hotels
      .map((h) => h.maKhachSan)
      .filter((id) => id && !detailedMap[id]);

    if (missingIds.length === 0) return undefined;

    setLoadingDetails(true);
    Promise.allSettled(missingIds.map((id) => api.hotels.getById(id)))
      .then((results) => {
        if (!active) return;
        const updates = {};
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled' && res.value) {
            updates[missingIds[idx]] = res.value;
          }
        });
        if (Object.keys(updates).length > 0) {
          setDetailedMap((prev) => ({ ...prev, ...updates }));
        }
      })
      .finally(() => {
        if (active) setLoadingDetails(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, hotelIdsKey]);

  // Gộp dữ liệu cơ bản với dữ liệu chi tiết vừa tải và tạo bảng tra cứu tiện ích (amenityLookup) cho từng khách sạn
  const mergedHotels = useMemo(() => {
    return hotels.map((base) => {
      const detail = detailedMap[base.maKhachSan];
      const merged = detail ? { ...base, ...detail } : base;
      const amenities = normalizeAmenities(merged.tienNghi);
      const amenityLookup = amenities.reduce((acc, item) => {
        acc[item.key] = item;
        return acc;
      }, {});

      return {
        maKhachSan: merged.maKhachSan || base.maKhachSan,
        ten: merged.ten || base.ten,
        anhDaiDien: merged.anhDaiDien || base.anhDaiDien || '/images/vinh_ha_long.jpg',
        tenDiaDiem: merged.tenDiaDiem || base.tenDiaDiem || '',
        tinhThanh: merged.tinhThanh || base.tinhThanh || '',
        diaChi: merged.diaChi || base.diaChi || '',
        soSao: Number(merged.soSao || base.soSao || 0),
        diemDanhGia: Number(merged.diemDanhGia || base.diemDanhGia || 0),
        soDanhGia: Number(merged.soDanhGia ?? base.soDanhGia ?? 0),
        giaThamKhao: Number(merged.giaThamKhao || base.giaThamKhao || 0),
        donViTinh: merged.donViTinh || base.donViTinh || '/đêm',
        diemNoiBat: merged.diemNoiBat || base.diemNoiBat || '',
        moTa: merged.moTa || base.moTa || '',
        bookingUrl: merged.bookingUrl || base.bookingUrl || '',
        loaiHinh: normalizeCategories(merged.loaiHinh?.length ? merged.loaiHinh : base.loaiHinh),
        amenities,
        amenityLookup,
      };
    });
  }, [hotels, detailedMap]);

  // Xác định giá thấp nhất và điểm đánh giá cao nhất để gắn nhãn nổi bật (chỉ gắn khi các khách sạn có sự chênh lệch)
  const { lowestPrice, highestRating } = useMemo(() => {
    const validPrices = mergedHotels
      .map((h) => h.giaThamKhao)
      .filter((p) => Number.isFinite(p) && p > 0);
    const minP = validPrices.length > 0 ? Math.min(...validPrices) : null;
    const maxP = validPrices.length > 0 ? Math.max(...validPrices) : null;

    const validRatings = mergedHotels
      .map((h) => h.diemDanhGia)
      .filter((r) => Number.isFinite(r) && r > 0);
    const minR = validRatings.length > 0 ? Math.min(...validRatings) : null;
    const maxR = validRatings.length > 0 ? Math.max(...validRatings) : null;

    return {
      lowestPrice: minP !== null && minP !== maxP ? minP : null,
      highestRating: maxR !== null && maxR !== minR ? maxR : null,
    };
  }, [mergedHotels]);

  // Tổng hợp danh sách tiện nghi hợp nhất của tất cả khách sạn để dựng ma trận so sánh
  const allAmenities = useMemo(() => {
    const map = new Map();
    mergedHotels.forEach((hotel) => {
      hotel.amenities.forEach((am) => {
        if (!map.has(am.key)) {
          map.set(am.key, {
            key: am.key,
            ten: am.ten,
            icon: am.icon,
          });
        }
      });
    });

    const list = Array.from(map.values());
    if (!onlyDifferences) return list;

    // Khi bật chế độ "Chỉ hiện điểm khác biệt", bỏ qua tiện ích mà tất cả khách sạn đều có
    return list.filter((am) => {
      const count = mergedHotels.filter((h) => Boolean(h.amenityLookup[am.key])).length;
      return count > 0 && count < mergedHotels.length;
    });
  }, [mergedHotels, onlyDifferences]);

  // Chỉ hiển thị modal khi đang mở và có từ 2 khách sạn trở lên
  if (!isOpen || mergedHotels.length < 2) return null;

  // Đóng modal và chuyển hướng sang trang chi tiết của khách sạn được chọn
  const handleViewDetail = (hotelId) => {
    onClose();
    navigate(`/service/hotel/${hotelId}`);
  };

  const colCount = mergedHotels.length;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="So sánh khách sạn"
    >
      <div
        className="bg-white rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Phần tiêu đề đầu modal gồm số lượng lựa chọn, nút lọc điểm khác biệt và nút đóng */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 bg-slate-50/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <Scale size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  So sánh khách sạn &amp; resort
                </h2>
                <span className="text-xs font-bold bg-sky-100 text-sky-700 px-2.5 py-0.5 rounded-full">
                  {colCount} lựa chọn
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                Đặt cạnh nhau để dễ dàng so sánh giá phòng, đánh giá và hệ thống tiện ích nghỉ dưỡng
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Nút bật/tắt chế độ chỉ hiển thị các tiện ích khác nhau */}
            <button
              type="button"
              onClick={() => setOnlyDifferences((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                onlyDifferences
                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-sky-700'
              }`}
              title="Ẩn các tiện ích mà tất cả khách sạn đều có"
            >
              <SlidersHorizontal size={14} />
              <span>Chỉ hiện điểm khác biệt</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Đóng bảng so sánh"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Vùng bảng so sánh có thanh cuộn dọc và ngang */}
        <div className="flex-1 overflow-auto">
          {/* Thanh thông báo trạng thái đang tải đồng bộ thông tin chi tiết từ máy chủ */}
          {loadingDetails && (
            <div className="flex items-center justify-center gap-2 py-2 bg-sky-50 border-b border-sky-100 text-xs font-semibold text-sky-700">
              <Loader2 size={14} className="animate-spin" />
              <span>Đang đồng bộ thông tin tiện ích chi tiết...</span>
            </div>
          )}

          <div className="min-w-[680px]">
            <table className="w-full border-collapse table-fixed">
              <colgroup>
                <col className="w-40 sm:w-48" />
                {mergedHotels.map((h) => (
                  <col key={h.maKhachSan} />
                ))}
              </colgroup>

              {/* Hàng tiêu đề cố định trên cùng hiển thị ảnh, địa danh, nút gỡ và tên từng khách sạn */}
              <thead className="sticky top-0 z-20 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
                <tr className="border-b border-slate-200">
                  <th className="p-4 text-left align-bottom bg-slate-50/90 border-r border-slate-200">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                      Tiêu chí
                    </span>
                    <span className="text-sm font-bold text-slate-700">
                      Thông tin chung
                    </span>
                  </th>

                  {mergedHotels.map((hotel) => (
                    <th
                      key={hotel.maKhachSan}
                      className="p-3 sm:p-4 text-left align-top border-r last:border-r-0 border-slate-200 bg-white"
                    >
                      <div className="relative rounded-xl overflow-hidden h-32 sm:h-36 bg-slate-100 mb-3 group">
                        <img
                          src={hotel.anhDaiDien}
                          alt={hotel.ten}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/images/vinh_ha_long.jpg';
                          }}
                          className="w-full h-full object-cover"
                        />
                        {(hotel.tenDiaDiem || hotel.tinhThanh) && (
                          <span className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-xs text-white text-[11px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 max-w-[82%] truncate">
                            <MapPin size={11} className="text-sky-300 shrink-0" />
                            <span className="truncate">{hotel.tenDiaDiem || hotel.tinhThanh}</span>
                          </span>
                        )}
                        {onRemoveHotel && (
                          <button
                            type="button"
                            onClick={() => onRemoveHotel(hotel.maKhachSan)}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/65 hover:bg-rose-600 text-white transition-colors cursor-pointer"
                            title="Bỏ khách sạn này khỏi bảng so sánh"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleViewDetail(hotel.maKhachSan)}
                        className="text-left text-sm sm:text-base font-extrabold text-slate-900 hover:text-sky-700 transition-colors line-clamp-2 leading-snug cursor-pointer"
                      >
                        {hotel.ten}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 text-sm">
                {/* 1. Hàng so sánh giá phòng tham khảo (gắn nhãn "Giá tốt nhất" cho mức giá thấp nhất) */}
                <tr className="bg-sky-50/30">
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Giá tham khảo
                  </td>
                  {mergedHotels.map((hotel) => {
                    const isLowest = lowestPrice !== null && hotel.giaThamKhao === lowestPrice;
                    return (
                      <td
                        key={hotel.maKhachSan}
                        className="p-4 border-r last:border-r-0 border-slate-200 align-top"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-lg sm:text-xl font-black text-sky-700">
                            {formatCurrency(hotel.giaThamKhao)}
                          </span>
                          {hotel.giaThamKhao > 0 && (
                            <span className="text-xs text-slate-500 font-medium">
                              {hotel.donViTinh}
                            </span>
                          )}
                        </div>
                        {isLowest && (
                          <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <Tag size={11} />
                            Giá tốt nhất
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* 2. Hàng so sánh tiêu chuẩn hạng sao */}
                <tr>
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Tiêu chuẩn sao
                  </td>
                  {mergedHotels.map((hotel) => {
                    const stars = Math.min(5, Math.max(0, Math.round(hotel.soSao || 0)));
                    return (
                      <td
                        key={hotel.maKhachSan}
                        className="p-4 border-r last:border-r-0 border-slate-200 align-middle"
                      >
                        {stars > 0 ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  size={15}
                                  className={
                                    s <= stars
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-200'
                                  }
                                />
                              ))}
                            </div>
                            <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-md">
                              {stars} sao
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">Chưa cập nhật</span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* 3. Hàng so sánh điểm đánh giá khách hàng (gắn nhãn cho điểm cao nhất) */}
                <tr>
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Đánh giá khách hàng
                  </td>
                  {mergedHotels.map((hotel) => {
                    const isBest = highestRating !== null && hotel.diemDanhGia === highestRating;
                    return (
                      <td
                        key={hotel.maKhachSan}
                        className="p-4 border-r last:border-r-0 border-slate-200 align-top"
                      >
                        {hotel.diemDanhGia > 0 ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Star size={16} className="fill-amber-400 text-amber-400 shrink-0" />
                              <span className="font-extrabold text-slate-900 text-base">
                                {hotel.diemDanhGia.toFixed(1)}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">/ 5.0</span>
                              {hotel.soDanhGia > 0 && (
                                <span className="text-xs text-slate-500">
                                  ({hotel.soDanhGia} lượt)
                                </span>
                              )}
                            </div>
                            {isBest && (
                              <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">
                                <Award size={11} />
                                Đánh giá cao nhất
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">Chưa có đánh giá</span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* 4. Hàng so sánh địa chỉ */}
                <tr>
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Địa chỉ
                  </td>
                  {mergedHotels.map((hotel) => (
                    <td
                      key={hotel.maKhachSan}
                      className="p-4 border-r last:border-r-0 border-slate-200 align-top text-slate-600 text-xs sm:text-sm leading-relaxed"
                    >
                      <div className="flex items-start gap-1.5">
                        <MapPin size={14} className="text-sky-600 shrink-0 mt-0.5" />
                        <span>{hotel.diaChi || hotel.tenDiaDiem || hotel.tinhThanh || 'Đang cập nhật'}</span>
                      </div>
                    </td>
                  ))}
                </tr>

                {/* 5. Hàng so sánh điểm nổi bật hoặc đoạn mô tả ngắn */}
                <tr>
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Điểm nổi bật
                  </td>
                  {mergedHotels.map((hotel) => (
                    <td
                      key={hotel.maKhachSan}
                      className="p-4 border-r last:border-r-0 border-slate-200 align-top text-slate-600 text-xs sm:text-sm leading-relaxed"
                    >
                      {hotel.diemNoiBat ? (
                        <div className="flex items-start gap-1.5">
                          <Sparkles size={14} className="text-amber-500 shrink-0 mt-0.5" />
                          <span>{hotel.diemNoiBat}</span>
                        </div>
                      ) : hotel.moTa ? (
                        <p className="line-clamp-3 text-slate-500">{hotel.moTa}</p>
                      ) : (
                        <span className="text-slate-400 text-xs">Chưa có mô tả nổi bật</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* 6. Hàng so sánh các loại hình du lịch liên quan */}
                <tr>
                  <td className="p-4 font-bold text-slate-700 bg-slate-50/70 border-r border-slate-200">
                    Loại hình du lịch
                  </td>
                  {mergedHotels.map((hotel) => (
                    <td
                      key={hotel.maKhachSan}
                      className="p-4 border-r last:border-r-0 border-slate-200 align-top"
                    >
                      {hotel.loaiHinh.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {hotel.loaiHinh.map((cat, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200/70"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">Chưa phân loại</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* 7. Thanh tiêu đề phân khu ma trận so sánh tiện ích nghỉ dưỡng */}
                <tr className="bg-slate-100/90">
                  <td
                    colSpan={colCount + 1}
                    className="px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-600"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 size={14} className="text-sky-600" />
                        So sánh tiện ích nghỉ dưỡng
                      </span>
                      <span className="text-[11px] font-semibold normal-case text-slate-500">
                        {onlyDifferences
                          ? `Đang hiển thị ${allAmenities.length} tiện ích khác biệt`
                          : `Tổng cộng ${allAmenities.length} tiện ích`}
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Hàng tổng hợp tổng số tiện ích của từng khách sạn */}
                <tr className="bg-slate-50/50">
                  <td className="p-3.5 font-bold text-slate-700 bg-slate-50/80 border-r border-slate-200 text-xs sm:text-sm">
                    Tổng số tiện ích
                  </td>
                  {mergedHotels.map((hotel) => (
                    <td
                      key={hotel.maKhachSan}
                      className="p-3.5 border-r last:border-r-0 border-slate-200 text-xs sm:text-sm font-bold text-slate-700"
                    >
                      {hotel.amenities.length} tiện ích
                    </td>
                  ))}
                </tr>

                {/* Các hàng đối chiếu chi tiết từng tiện ích giữa các khách sạn */}
                {allAmenities.length > 0 ? (
                  allAmenities.map((am) => (
                    <tr key={am.key} className="hover:bg-sky-50/20 transition-colors">
                      <td className="p-3.5 bg-slate-50/60 border-r border-slate-200">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700">
                          {renderAmenityIcon(am.icon, 'w-4 h-4')}
                          <span className="leading-snug">{am.ten}</span>
                        </div>
                      </td>
                      {mergedHotels.map((hotel) => {
                        const matched = hotel.amenityLookup[am.key];
                        return (
                          <td
                            key={hotel.maKhachSan}
                            className="p-3.5 border-r last:border-r-0 border-slate-200 align-middle"
                          >
                            {matched ? (
                              <div className="flex items-start gap-1.5 text-emerald-700">
                                <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                                <span className="text-xs font-semibold text-slate-700">
                                  {matched.ghiChu ? matched.ghiChu : 'Có sẵn'}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-slate-300">
                                <Minus size={16} />
                                <span className="text-xs text-slate-400">Không liệt kê</span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={colCount + 1}
                      className="p-6 text-center text-xs sm:text-sm text-slate-500"
                    >
                      {onlyDifferences
                        ? 'Các khách sạn được chọn đều có hệ thống tiện ích tương đồng nhau.'
                        : 'Chưa có danh sách tiện ích chi tiết cho các khách sạn này.'}
                    </td>
                  </tr>
                )}

                {/* 8. Hàng nút thao tác cuối bảng: xem chi tiết và đặt phòng trực tuyến */}
                <tr className="bg-slate-50/80">
                  <td className="p-4 font-bold text-slate-700 border-r border-slate-200">
                    Thao tác
                  </td>
                  {mergedHotels.map((hotel) => (
                    <td
                      key={hotel.maKhachSan}
                      className="p-4 border-r last:border-r-0 border-slate-200 align-middle"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewDetail(hotel.maKhachSan)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-sky-200 bg-white hover:bg-sky-50 text-sky-700 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                        >
                          <span>Xem chi tiết</span>
                          <ChevronRight size={15} />
                        </button>

                        {hotel.bookingUrl && (
                          <a
                            href={hotel.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm transition-colors shadow-xs"
                          >
                            <span>Đặt phòng</span>
                            <ExternalLink size={14} />
                          </a>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );

  // Render modal trực tiếp vào document.body bằng Portal để nổi phủ toàn màn hình
  return createPortal(modalContent, document.body);
};

export default HotelCompareModal;
