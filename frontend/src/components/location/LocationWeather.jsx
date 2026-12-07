import React, { useState, useEffect, useCallback } from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Droplets,
  Wind,
  Thermometer,
  Compass,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';

// Ánh xạ mã biểu tượng thời tiết trả về từ API sang component icon tương ứng
const renderWeatherIcon = (iconKey, className = 'w-6 h-6') => {
  switch (iconKey) {
    case 'sun':
      return <Sun className={`${className} text-amber-500`} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-400`} />;
    case 'cloud-sun':
      return <CloudSun className={`${className} text-amber-500`} />;
    case 'cloud-fog':
      return <CloudFog className={`${className} text-slate-500`} />;
    case 'cloud-drizzle':
      return <CloudDrizzle className={`${className} text-sky-500`} />;
    case 'cloud-rain':
      return <CloudRain className={`${className} text-sky-600`} />;
    case 'cloud-lightning':
      return <CloudLightning className={`${className} text-amber-600`} />;
    default:
      return <Cloud className={`${className} text-slate-500`} />;
  }
};

// Định dạng chuỗi ngày dự báo (YYYY-MM-DD) thành nhãn thân thiện như "Hôm nay" hoặc "Th 2, 15/06"
const formatForecastDay = (dateStr, index) => {
  if (index === 0) return 'Hôm nay';
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  const weekdays = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
  const dayName = weekdays[parsed.getDay()];
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${dayName}, ${dd}/${mm}`;
};

// Khu vực hiển thị thời tiết thực tế, gợi ý du lịch theo thời tiết và dự báo 5 ngày tới
const LocationWeather = ({ location }) => {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Kiểm tra địa danh có tọa độ địa lý để gọi API thời tiết hay không
  const hasCoords =
    location &&
    location.viDo !== null &&
    location.viDo !== undefined &&
    location.kinhDo !== null &&
    location.kinhDo !== undefined;

  // Gọi API lấy dữ liệu thời tiết hiện tại và dự báo 5 ngày của địa danh
  const fetchWeather = useCallback(async () => {
    if (!location?.maDiaDiem || !hasCoords) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(false);
      const res = await api.locations.getWeather(location.maDiaDiem);
      setWeather(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [location?.maDiaDiem, hasCoords]);

  // Tự động tải dữ liệu thời tiết khi địa danh hoặc tọa độ thay đổi
  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  // Ẩn khung thời tiết nếu địa danh không có tọa độ
  if (!hasCoords) return null;

  // Trạng thái đang tải: hiển thị khung xương (skeleton)
  if (loading) {
    return (
      <section className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-7 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-5">
          <div className="h-6 w-52 bg-slate-200 animate-pulse rounded-lg" />
          <div className="h-5 w-28 bg-slate-100 animate-pulse rounded-full" />
        </div>
        <div className="h-24 bg-slate-100 animate-pulse rounded-2xl mb-4" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[...Array(5)].map((_, idx) => (
            <div key={idx} className="h-24 bg-slate-100 animate-pulse rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  // Trạng thái lỗi hoặc không có dữ liệu thời tiết: hiển thị thông báo và nút thử lại
  if (error || !weather?.current) {
    return (
      <section className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <CloudSun className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Thời tiết tại {location.ten}
            </h3>
            <p className="text-xs text-slate-500">
              Tạm thời chưa kết nối được dữ liệu thời tiết trực tuyến.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchWeather}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Thử lại</span>
        </button>
      </section>
    );
  }

  const { current, daily = [] } = weather;

  return (
    <section className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-7 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5">
      {/* Tiêu đề khu vực thời tiết, huy hiệu trạng thái thực tế và nút làm mới */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
            {renderWeatherIcon(current.icon, 'w-5 h-5')}
          </span>
          <span>Thời tiết tại {location.ten}</span>
        </h2>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-100 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Thời tiết thực tế</span>
          </span>
          <button
            type="button"
            onClick={fetchWeather}
            title="Cập nhật lại thời tiết"
            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Thẻ tóm tắt điều kiện thời tiết hiện tại */}
      <div className="rounded-2xl bg-gradient-to-br from-sky-50 via-white to-cyan-50/70 border border-sky-100/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white border border-sky-100 shadow-sm flex items-center justify-center shrink-0">
            {renderWeatherIcon(current.icon, 'w-9 h-9')}
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-slate-900 tracking-tight">
                {current.temperature !== null ? `${current.temperature}°C` : '--'}
              </span>
              <span className="text-sm font-bold text-sky-700">
                {current.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {location.tinhThanh || location.ten} - Nguồn Open-Meteo
            </p>
          </div>
        </div>

        {/* Ba chỉ số phụ: nhiệt độ cảm giác, độ ẩm không khí và tốc độ gió */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="bg-white/90 rounded-xl border border-slate-100 px-3 py-2.5 text-center shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500">
              <Thermometer className="w-3.5 h-3.5 text-orange-500" />
              <span>Cảm giác</span>
            </div>
            <span className="text-sm font-bold text-slate-800 block mt-0.5">
              {current.apparentTemperature !== null ? `${current.apparentTemperature}°C` : '--'}
            </span>
          </div>
          <div className="bg-white/90 rounded-xl border border-slate-100 px-3 py-2.5 text-center shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500">
              <Droplets className="w-3.5 h-3.5 text-sky-500" />
              <span>Độ ẩm</span>
            </div>
            <span className="text-sm font-bold text-slate-800 block mt-0.5">
              {current.humidity !== null ? `${current.humidity}%` : '--'}
            </span>
          </div>
          <div className="bg-white/90 rounded-xl border border-slate-100 px-3 py-2.5 text-center shadow-2xs">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500">
              <Wind className="w-3.5 h-3.5 text-teal-500" />
              <span>Gió</span>
            </div>
            <span className="text-sm font-bold text-slate-800 block mt-0.5">
              {current.windSpeed !== null ? `${current.windSpeed} km/h` : '--'}
            </span>
          </div>
        </div>
      </div>

      {/* Lời khuyên du lịch thông minh dựa trên điều kiện thời tiết hiện tại */}
      {current.advice && (
        <div className="rounded-2xl bg-sky-50/60 border border-sky-100 px-4 py-3 flex items-start gap-3">
          <Compass className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <span className="font-bold text-sky-900">Gợi ý du lịch: </span>
            {current.advice}
          </p>
        </div>
      )}

      {/* Lưới dự báo thời tiết cho 5 ngày tiếp theo */}
      {daily.length > 0 && (
        <div>
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2.5">
            Dự báo 5 ngày tới
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {daily.slice(0, 5).map((day, idx) => (
              <div
                key={day.date || idx}
                className={`rounded-2xl border p-3 flex flex-col items-center text-center transition-colors ${
                  idx === 0
                    ? 'bg-sky-50/70 border-sky-200'
                    : 'bg-slate-50/70 border-slate-100 hover:border-sky-200 hover:bg-sky-50/30'
                }`}
              >
                <span className={`text-xs font-bold ${idx === 0 ? 'text-sky-700' : 'text-slate-700'}`}>
                  {formatForecastDay(day.date, idx)}
                </span>
                <div className="my-2">
                  {renderWeatherIcon(day.icon, 'w-6 h-6')}
                </div>
                <span className="text-[11px] text-slate-500 line-clamp-1 mb-1" title={day.label}>
                  {day.label}
                </span>
                <div className="text-xs font-bold text-slate-800">
                  <span>{day.tempMax !== null ? `${day.tempMax}°` : '--'}</span>
                  <span className="text-slate-400 font-medium mx-1">/</span>
                  <span className="text-slate-500 font-semibold">{day.tempMin !== null ? `${day.tempMin}°` : '--'}</span>
                </div>
                <div className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-600">
                  <Droplets className="w-3 h-3" />
                  <span>{day.rainChance}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default LocationWeather;
