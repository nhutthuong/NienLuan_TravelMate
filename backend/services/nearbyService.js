// Dịch vụ tính khoảng cách địa lý và tổng hợp danh sách điểm tham quan, khách sạn lân cận

// Chuyển đổi góc từ đơn vị độ (degree) sang radian để dùng cho các hàm lượng giác
const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Tính khoảng cách đường chim bay (km) giữa hai tọa độ địa lý theo công thức Haversine.
 * Công thức:
 *   h = sin²(Δlat / 2) + cos(lat1) * cos(lat2) * sin²(Δlng / 2)
 *   c = 2 * atan2(√h, √(1 - h))
 *   d = R * c  (với bán kính trung bình Trái Đất R = 6371 km)
 * @returns {number|null} Khoảng cách theo đơn vị km, hoặc null nếu có tọa độ không hợp lệ
 */
const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  // Ép kiểu cả 4 giá trị vĩ độ, kinh độ sang số thực
  const a1 = parseFloat(lat1);
  const o1 = parseFloat(lng1);
  const a2 = parseFloat(lat2);
  const o2 = parseFloat(lng2);
  // Nếu bất kỳ tọa độ nào không phải số hợp lệ (NaN) thì không thể tính khoảng cách
  if ([a1, o1, a2, o2].some((v) => isNaN(v))) return null;

  // Bán kính trung bình của Trái Đất tính theo ki-lô-mét
  const R = 6371;
  // Tính hiệu vĩ độ và hiệu kinh độ theo đơn vị radian
  const dLat = toRad(a2 - a1);
  const dLng = toRad(o2 - o1);
  // Tính sẵn sin(Δlat/2) và sin(Δlng/2) để bình phương trong bước tiếp theo
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  // Tính giá trị trung gian h của công thức Haversine (nửa dây cung bình phương)
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * sinLng * sinLng;
  // Tính góc ở tâm c (radian) giữa hai điểm trên mặt cầu
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  // Nhân góc ở tâm với bán kính Trái Đất để thu được khoảng cách thực tế (km)
  return R * c;
};

/**
 * Định dạng khoảng cách (km) thành chuỗi hiển thị thân thiện cho người dùng (m hoặc km).
 * @param {number|null} km - Khoảng cách theo km
 * @returns {string|null} Chuỗi hiển thị (ví dụ: '350 m', '2.4 km') hoặc null nếu không hợp lệ
 */
const formatDistance = (km) => {
  // Trả về null nếu không có dữ liệu khoảng cách hợp lệ
  if (km === null || km === undefined || isNaN(km)) return null;
  // Dưới 1 km thì đổi sang mét, làm tròn đến mét và giữ mức tối thiểu 10 m để tránh hiển thị '0 m'
  if (km < 1) {
    return `${Math.max(10, Math.round(km * 1000))} m`;
  }
  // Từ 1 km trở lên thì hiển thị theo km với 1 chữ số thập phân
  return `${km.toFixed(1)} km`;
};

/**
 * Xây dựng danh sách các điểm tham quan và khách sạn lân cận từ dữ liệu nội bộ của hệ thống.
 * Quy trình: loại bỏ chính đối tượng đang xem -> tính khoảng cách -> lọc theo bán kính ->
 * gộp chung và chuẩn hóa cấu trúc -> sắp xếp gần nhất lên trước -> cắt theo giới hạn limit.
 */
const buildInternalNearby = ({
  currentType,
  currentId,
  lat,
  lng,
  attractions = [],
  hotels = [],
  radiusMeters = null,
  limit = 20,
}) => {
  // Đổi bán kính lọc từ mét sang km; nếu không truyền radiusMeters thì không giới hạn bán kính
  const maxKm = radiusMeters ? radiusMeters / 1000 : null;
  // Mảng gộp chung cả điểm tham quan lẫn khách sạn đạt điều kiện
  const items = [];

  // Duyệt qua danh sách điểm tham quan để tính khoảng cách và chuẩn hóa dữ liệu
  for (const att of attractions) {
    // Bỏ qua chính điểm tham quan mà người dùng đang xem chi tiết
    if (currentType === 'attraction' && String(att.maDiemTQ) === String(currentId)) {
      continue;
    }
    // Tính khoảng cách từ tọa độ tâm (lat, lng) tới điểm tham quan
    const distanceKm = calculateDistanceKm(lat, lng, att.viDo, att.kinhDo);
    // Nếu có đặt giới hạn bán kính và điểm này nằm ngoài bán kính thì loại bỏ
    if (maxKm !== null && distanceKm !== null && distanceKm > maxKm) {
      continue;
    }
    // Đưa điểm tham quan đã chuẩn hóa (kèm giá trị mặc định cho ảnh, đánh giá, giá vé) vào danh sách kết quả
    items.push({
      id: att.maDiemTQ,
      type: 'attraction',
      ten: att.ten,
      anhUrl: att.anhDaiDien || att.anhUrl || '/images/cau_vang.jpg',
      diaChi: att.diaChi || '',
      viDo: att.viDo,
      kinhDo: att.kinhDo,
      diemDanhGia: att.diemDanhGia || 5.0,
      giaVe: att.giaVe || 'Miễn phí',
      gioMoCua: att.gioMoCua || '',
      // Làm tròn khoảng cách tới 2 chữ số thập phân (nếu tính được) để dễ sắp xếp và hiển thị
      distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(2)) : null,
      distanceText: formatDistance(distanceKm),
    });
  }

  // Duyệt qua danh sách khách sạn với quy trình tương tự
  for (const h of hotels) {
    // Bỏ qua chính khách sạn mà người dùng đang xem chi tiết
    if (currentType === 'hotel' && String(h.maKhachSan) === String(currentId)) {
      continue;
    }
    // Tính khoảng cách từ tọa độ tâm (lat, lng) tới khách sạn
    const distanceKm = calculateDistanceKm(lat, lng, h.viDo, h.kinhDo);
    // Bỏ qua nếu khách sạn nằm ngoài bán kính tìm kiếm
    if (maxKm !== null && distanceKm !== null && distanceKm > maxKm) {
      continue;
    }
    // Đưa khách sạn đã chuẩn hóa vào danh sách gộp chung
    items.push({
      id: h.maKhachSan,
      type: 'hotel',
      ten: h.ten,
      anhUrl: h.anhDaiDien || h.anhUrl || '/images/vinh_ha_long.jpg',
      diaChi: h.diaChi || '',
      viDo: h.viDo,
      kinhDo: h.kinhDo,
      soSao: h.soSao || 5.0,
      diemDanhGia: h.diemDanhGia || h.soSao || 5.0,
      giaThamKhao: h.giaThamKhao || 0,
      donViTinh: h.donViTinh || '/đêm',
      distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(2)) : null,
      distanceText: formatDistance(distanceKm),
    });
  }

  // Sắp xếp toàn bộ danh sách theo khoảng cách tăng dần; các mục không có tọa độ (distanceKm = null) bị đẩy xuống cuối
  items.sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return 0;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  });

  // Trả về tối đa `limit` mục gần nhất
  return items.slice(0, limit);
};

// Xuất các tiện ích tính khoảng cách và tìm địa điểm lân cận
module.exports = {
  calculateDistanceKm,
  formatDistance,
  buildInternalNearby,
};
