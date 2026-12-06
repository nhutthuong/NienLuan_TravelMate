const toRad = (deg) => (deg * Math.PI) / 180;

const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  const a1 = parseFloat(lat1);
  const o1 = parseFloat(lng1);
  const a2 = parseFloat(lat2);
  const o2 = parseFloat(lng2);
  if ([a1, o1, a2, o2].some((v) => isNaN(v))) return null;

  const R = 6371;
  const dLat = toRad(a2 - a1);
  const dLng = toRad(o2 - o1);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
};

const formatDistance = (km) => {
  if (km === null || km === undefined || isNaN(km)) return null;
  if (km < 1) {
    return `${Math.max(10, Math.round(km * 1000))} m`;
  }
  return `${km.toFixed(1)} km`;
};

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
  const maxKm = radiusMeters ? radiusMeters / 1000 : null;
  const items = [];

  for (const att of attractions) {
    if (currentType === 'attraction' && String(att.maDiemTQ) === String(currentId)) {
      continue;
    }
    const distanceKm = calculateDistanceKm(lat, lng, att.viDo, att.kinhDo);
    if (maxKm !== null && distanceKm !== null && distanceKm > maxKm) {
      continue;
    }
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
      distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(2)) : null,
      distanceText: formatDistance(distanceKm),
    });
  }

  for (const h of hotels) {
    if (currentType === 'hotel' && String(h.maKhachSan) === String(currentId)) {
      continue;
    }
    const distanceKm = calculateDistanceKm(lat, lng, h.viDo, h.kinhDo);
    if (maxKm !== null && distanceKm !== null && distanceKm > maxKm) {
      continue;
    }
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

  items.sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return 0;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  });

  return items.slice(0, limit);
};

module.exports = {
  calculateDistanceKm,
  formatDistance,
  buildInternalNearby,
};
