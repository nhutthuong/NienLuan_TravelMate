import React, { useState } from 'react';
import { X, MapPin, ExternalLink } from 'lucide-react';

// Modal hiển thị bản đồ Google Maps tương tác theo tên địa điểm hoặc tọa độ GPS
const LocationMapModal = ({ location, onClose }) => {
  // Chế độ hiển thị bản đồ: 'place' (theo tên địa điểm) hoặc 'gps' (theo tọa độ chính xác)
  const [mapMode, setMapMode] = useState('place');

  // Không render modal nếu chưa có dữ liệu địa danh
  if (!location) return null;

  // Kiểm tra địa danh có đầy đủ vĩ độ và kinh độ dạng số hợp lệ hay không
  const hasCoords =
    location.viDo !== undefined &&
    location.viDo !== null &&
    location.kinhDo !== undefined &&
    location.kinhDo !== null &&
    !isNaN(Number(location.viDo)) &&
    !isNaN(Number(location.kinhDo));

  // Ghép chuỗi truy vấn gồm tên địa danh, tỉnh thành (nếu chưa có trong tên) và Việt Nam
  const placeQuery = (() => {
    const name = (location.ten || '').trim();
    const prov = (location.tinhThanh || '').trim();
    if (!name) return prov;
    if (prov && !name.toLowerCase().includes(prov.toLowerCase())) {
      return `${name}, ${prov}, Việt Nam`;
    }
    return `${name}, Việt Nam`;
  })();

  // Đường dẫn nhúng bản đồ Google Maps trong iframe (mặc định tọa độ Hạ Long nếu thiếu dữ liệu)
  const embedMapSrc =
    mapMode === 'place' && placeQuery
      ? `https://maps.google.com/maps?q=${encodeURIComponent(placeQuery)}${hasCoords ? `&ll=${location.viDo},${location.kinhDo}` : ''}&hl=vi&z=12&output=embed`
      : `https://maps.google.com/maps?q=${location.viDo || 20.91},${location.kinhDo || 107.18}&hl=vi&z=12&output=embed`;

  // Đường dẫn mở trực tiếp trên ứng dụng/trang web Google Maps ở tab mới
  const externalMapHref =
    mapMode === 'place' && placeQuery
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery)}`
      : `https://www.google.com/maps?q=${location.viDo || 20.91},${location.kinhDo || 107.18}&hl=vi`;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      {/* Hộp thoại chính của modal, chặn sự kiện click để không đóng khi bấm vào bên trong */}
      <div
        className="bg-white rounded-3xl w-full max-w-4xl p-6 relative shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nút đóng modal ở góc trên bên phải */}
        <button
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 transition cursor-pointer p-1 rounded-full hover:bg-gray-100"
          onClick={onClose}
        >
          <X className="w-6 h-6" />
        </button>

        {/* Thanh tiêu đề, thông tin tọa độ và bộ nút chuyển đổi chế độ xem bản đồ */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 pr-10">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <MapPin className="w-6 h-6 text-sky-600" />
              Bản đồ tương tác {location.ten}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Tọa độ:{' '}
              <span className="font-mono font-medium text-gray-700">
                {location.viDo}°N, {location.kinhDo}°E
              </span>{' '}
              - {location.tinhThanh}
            </p>
          </div>

          {/* Bộ chuyển đổi giữa chế độ tìm theo tên địa điểm và theo tọa độ GPS */}
          {hasCoords && placeQuery && (
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMapMode('place')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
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
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  mapMode === 'gps'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Theo tọa độ GPS
              </button>
            </div>
          )}
        </div>

        {/* Khung iframe hiển thị bản đồ nhúng (dùng key={mapMode} để tải lại khi đổi chế độ) */}
        <div className="rounded-2xl overflow-hidden h-[450px] border border-slate-200 shadow-inner bg-slate-100">
          <iframe
            key={mapMode}
            src={embedMapSrc}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Bản đồ ${location.ten}`}
          ></iframe>
        </div>

        {/* Phần chân modal chứa hướng dẫn thao tác và nút mở Google Maps ở tab mới */}
        <div className="mt-4 flex justify-between items-center gap-3 flex-wrap">
          <span className="text-xs text-gray-500">
            Sử dụng cử chỉ chuột để phóng to/thu nhỏ và di chuyển trên bản đồ.
          </span>
          <a
            href={externalMapHref}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition flex items-center gap-1.5"
          >
            <span>Mở trong Google Maps</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
};

export default LocationMapModal;

