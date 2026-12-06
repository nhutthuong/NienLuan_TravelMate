import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Navigation,
  Star,
  Building2,
  Compass,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';

const RADIUS_OPTIONS = [
  { label: '1 km', value: 1000 },
  { label: '3 km', value: 3000 },
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: 'Tất cả', value: null },
];

const ServiceNearby = ({
  serviceId,
  isHotel,
  serviceName,
  onNavigateService,
  formatCurrency,
}) => {
  const [radius, setRadius] = useState(5000);
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'attraction' | 'hotel'
  const [allItems, setAllItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchNearby = useCallback(async () => {
    if (!serviceId) return;
    try {
      setLoading(true);
      setError(false);
      const res = isHotel
        ? await api.hotels.getNearby(serviceId)
        : await api.attractions.getNearby(serviceId);
      setAllItems(Array.isArray(res?.internal) ? res.internal : []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [serviceId, isHotel]);

  useEffect(() => {
    fetchNearby();
  }, [fetchNearby]);

  const itemsInRadius = useMemo(() => {
    if (radius === null) return allItems;
    const maxKm = radius / 1000;
    return allItems.filter(
      (item) => item.distanceKm === null || item.distanceKm <= maxKm
    );
  }, [allItems, radius]);

  const filteredItems = useMemo(() => {
    if (typeFilter === 'all') return itemsInRadius;
    return itemsInRadius.filter((item) => item.type === typeFilter);
  }, [itemsInRadius, typeFilter]);

  const attractionCount = useMemo(
    () => itemsInRadius.filter((i) => i.type === 'attraction').length,
    [itemsInRadius]
  );
  const hotelCount = useMemo(
    () => itemsInRadius.filter((i) => i.type === 'hotel').length,
    [itemsInRadius]
  );

  return (
    <section className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5">
      {/* Header & Radius Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Navigation className="w-5 h-5 text-sky-600 shrink-0" />
            <span>Địa điểm lân cận</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Điểm check-in và khách sạn gần {serviceName} trên TravelMate
          </p>
        </div>

        <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold shrink-0 self-start sm:self-center whitespace-nowrap">
          {RADIUS_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setRadius(opt.value)}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                radius === opt.value
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Type Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
        <button
          type="button"
          onClick={() => setTypeFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
            typeFilter === 'all'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <span>Tất cả</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
              typeFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            {itemsInRadius.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTypeFilter('attraction')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
            typeFilter === 'attraction'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Điểm check-in</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
              typeFilter === 'attraction' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            {attractionCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTypeFilter('hotel')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
            typeFilter === 'hotel'
              ? 'bg-sky-600 text-white shadow-xs'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Khách sạn</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
              typeFilter === 'hotel' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            {hotelCount}
          </span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            Chưa thể tải danh sách địa điểm lân cận lúc này.
          </p>
          <button
            type="button"
            onClick={fetchNearby}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2.5">
          <p className="text-sm text-slate-500">
            {radius !== null
              ? `Không có địa điểm phù hợp trong bán kính ${radius / 1000} km.`
              : 'Chưa có địa điểm lân cận nào khác cùng khu vực.'}
          </p>
          {radius !== null && allItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRadius(null);
                setTypeFilter('all');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Xem tất cả cùng khu vực ({allItems.length})
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredItems.map((item) => (
            <div
              key={`${item.type}-${item.id}`}
              onClick={() => onNavigateService(item.type, item.id)}
              className="group flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50/80 hover:bg-sky-50/60 border border-slate-200/80 hover:border-sky-300 transition-all cursor-pointer"
            >
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                <img
                  src={item.anhUrl || '/images/vinh_ha_long.jpg'}
                  alt={item.ten}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/images/vinh_ha_long.jpg';
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      item.type === 'hotel'
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.type === 'hotel' ? (
                      <Building2 className="w-2.5 h-2.5" />
                    ) : (
                      <Compass className="w-2.5 h-2.5" />
                    )}
                    <span>{item.type === 'hotel' ? 'Khách sạn' : 'Điểm check-in'}</span>
                  </span>
                  {item.distanceText && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                      <Navigation className="w-2.5 h-2.5 text-sky-600" />
                      <span>Cách {item.distanceText}</span>
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-sm text-slate-900 group-hover:text-sky-700 truncate transition-colors">
                  {item.ten}
                </h3>

                <div className="flex items-center justify-between gap-2 mt-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>{Number(item.diemDanhGia || 5).toFixed(1)}</span>
                  </span>
                  <span className="font-bold text-sky-700 truncate">
                    {item.type === 'hotel'
                      ? `${formatCurrency ? formatCurrency(item.giaThamKhao) : item.giaThamKhao}${item.donViTinh || '/đêm'}`
                      : item.giaVe || 'Miễn phí'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default ServiceNearby;
