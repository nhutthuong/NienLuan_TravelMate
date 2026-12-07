import React, { useState } from 'react';
import {
  Compass,
  Sparkles,
  ShieldCheck,
  Check,
  Ticket,
  Clock,
  MapPin,
  ExternalLink,
} from 'lucide-react';
import { renderActivityIcon } from '../../utils/activityIcons';
import { renderAmenityIcon } from '../../utils/amenityIcons';

// Hàm tiện ích hiển thị biểu tượng hoạt động và tiện nghi với kích thước đồng nhất
const getActivityIcon = (iconName) => renderActivityIcon(iconName, 'w-4 h-4');
const getAmenityIcon = (iconName) => renderAmenityIcon(iconName, 'w-4 h-4');

// Khối hiển thị thông tin chi tiết dịch vụ: mô tả, tiện nghi/hoạt động và bản đồ vị trí nhúng
const ServiceInfo = ({ data, isHotel, isAttraction }) => {
  // Chế độ hiển thị bản đồ: 'place' (tìm theo tên địa điểm) hoặc 'gps' (ghim theo tọa độ chính xác)
  const [mapMode, setMapMode] = useState('place');

  // Kiểm tra dữ liệu có đầy đủ vĩ độ và kinh độ hợp lệ dạng số hay không
  const hasCoords =
    data.viDo !== undefined &&
    data.viDo !== null &&
    data.viDo !== '' &&
    data.kinhDo !== undefined &&
    data.kinhDo !== null &&
    data.kinhDo !== '' &&
    !isNaN(Number(data.viDo)) &&
    !isNaN(Number(data.kinhDo));

  // Tạo chuỗi truy vấn địa điểm kết hợp tên dịch vụ và khu vực/tỉnh thành (tránh lặp tên khu vực)
  const regionText = data.tinhThanh || data.tenDiaDiem || '';
  const placeQuery = (() => {
    const name = (data.ten || '').trim();
    if (!name) return regionText;
    if (regionText && !name.toLowerCase().includes(regionText.toLowerCase())) {
      return `${name}, ${regionText}`;
    }
    return name;
  })();

  // Đường dẫn nhúng bản đồ Google Maps vào iframe tùy theo chế độ đang chọn
  const embedMapSrc =
    mapMode === 'place' && placeQuery
      ? `https://maps.google.com/maps?q=${encodeURIComponent(placeQuery)}${hasCoords ? `&ll=${data.viDo},${data.kinhDo}` : ''}&hl=vi&z=16&output=embed`
      : `https://maps.google.com/maps?q=${data.viDo},${data.kinhDo}&hl=vi&z=16&output=embed`;

  // Đường dẫn mở trực tiếp vị trí trên trang Google Maps ở tab mới
  const externalMapHref =
    mapMode === 'place' && placeQuery
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery)}`
      : `https://www.google.com/maps?q=${data.viDo},${data.kinhDo}&hl=vi`;

  return (
    <>
      {/* Khối thông tin giới thiệu và điểm nhấn trải nghiệm */}
      <section className="bg-white p-7 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Compass className="w-6 h-6 text-sky-600" />
          Thông tin giới thiệu
        </h2>
        <div className="text-gray-700 leading-relaxed text-base whitespace-pre-line mb-6">
          {data.moTa}
        </div>

        {/* Hộp nổi bật tóm tắt điểm nhấn trải nghiệm nếu dịch vụ có dữ liệu này */}
        {data.diemNoiBat && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-amber-900">
            <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm mb-0.5">Điểm nhấn trải nghiệm:</h4>
              <p className="text-sm leading-relaxed">{data.diemNoiBat}</p>
            </div>
          </div>
        )}
      </section>

      {/* Khối tiện nghi (cho khách sạn) hoặc hoạt động & thông tin tham quan (cho điểm tham quan) */}
      <section className="bg-white p-7 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          {isHotel ? (
            <>
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              Tiện nghi & Dịch vụ chuẩn nghỉ dưỡng
            </>
          ) : (
            <>
              <Ticket className="w-6 h-6 text-sky-600" />
              Hoạt động & Thông tin tham quan
            </>
          )}
        </h2>

        {/* Trường hợp là khách sạn: hiển thị danh sách tiện nghi hoặc mô tả mặc định */}
        {isHotel && (
          <div>
            {Array.isArray(data.tienNghi) && data.tienNghi.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {data.tienNghi.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100"
                  >
                    <div className="mt-0.5 w-8 h-8 rounded-xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center flex-shrink-0">
                      {getAmenityIcon(typeof item === 'object' ? item.icon : 'sparkles')}
                    </div>
                    <div>
                      <span className="text-gray-800 font-semibold text-sm block">
                        {typeof item === 'string' ? item : item.ten}
                      </span>
                      {item.ghiChu && (
                        <span className="text-xs text-gray-500 block mt-0.5">
                          {item.ghiChu}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm italic">
                Tiện nghi cơ bản gồm phòng nghỉ cao cấp, dịch vụ dọn phòng và lễ tân.
              </p>
            )}
          </div>
        )}

        {/* Trường hợp là điểm tham quan: hiển thị giờ mở cửa, giá vé và danh sách hoạt động nổi bật */}
        {isAttraction && (
          <div className="space-y-6">
            {/* Hai thẻ thông tin cơ bản: khung giờ đón khách và giá vé tham khảo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Giờ mở cửa đón khách
                </span>
                <span className="text-base font-bold text-gray-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-600" />
                  {data.gioMoCua || 'Cả ngày (06:00 – 18:00)'}
                </span>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Giá vé tham khảo
                </span>
                <span className="text-base font-bold text-emerald-700 flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-emerald-600" />
                  {data.giaVe || 'Miễn phí'}
                </span>
              </div>
            </div>

            {/* Lưới hiển thị các hoạt động và trải nghiệm nổi bật nếu có */}
            {Array.isArray(data.hoatDong) && data.hoatDong.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Hoạt động &amp; Trải nghiệm nổi bật:</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {data.hoatDong.map((act, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3.5 bg-amber-50/40 rounded-2xl border border-amber-100 hover:border-amber-300 transition-all shadow-xs"
                    >
                      <div className="mt-0.5 w-8 h-8 rounded-xl bg-white border border-amber-200/80 shadow-xs flex items-center justify-center flex-shrink-0">
                        {getActivityIcon(act.icon)}
                      </div>
                      <div className="min-w-0">
                        <span className="text-gray-900 font-bold text-sm block leading-snug">
                          {act.ten}
                        </span>
                        {act.ghiChu && (
                          <span className="text-xs text-gray-600 block mt-1 leading-relaxed">
                            {act.ghiChu}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bản đồ vị trí Google Maps nhúng trực tiếp (hiển thị cho cả khách sạn và điểm tham quan) */}
        {(hasCoords || placeQuery) && (
          <div className="mt-6 p-4 bg-slate-50/80 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Vị trí trên bản đồ
                </span>
                {hasCoords && (
                  <span className="font-mono text-[11px] text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                    {Number(data.viDo).toFixed(4)}°N, {Number(data.kinhDo).toFixed(4)}°E
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Bộ chuyển đổi giữa chế độ tìm theo địa điểm và ghim theo tọa độ GPS */}
                {hasCoords && placeQuery && (
                  <div className="inline-flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setMapMode('place')}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        mapMode === 'place'
                          ? 'bg-sky-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Theo địa điểm
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapMode('gps')}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        mapMode === 'gps'
                          ? 'bg-sky-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Theo tọa độ GPS
                    </button>
                  </div>
                )}

                {/* Liên kết mở vị trí trực tiếp trên Google Maps ở cửa sổ mới */}
                <a
                  href={externalMapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <span>Mở Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            {/* Khung iframe nhúng bản đồ; dùng key={mapMode} để làm mới bản đồ khi người dùng đổi chế độ */}
            <div className="w-full h-56 sm:h-64 rounded-xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100">
              <iframe
                key={mapMode}
                src={embedMapSrc}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={`Bản đồ ${data.ten}`}
              />
            </div>
          </div>
        )}
      </section>
    </>
  );
};

export default ServiceInfo;

