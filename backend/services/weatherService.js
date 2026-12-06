const axios = require('axios');

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_TTL_MS = 15 * 60 * 1000;
const weatherCache = new Map();

const mapWeatherCode = (code, isDay = true) => {
  const num = Number(code);
  if (num === 0) {
    return {
      label: isDay ? 'Trời quang đãng' : 'Trời quang mây',
      icon: isDay ? 'sun' : 'moon',
      category: 'clear',
    };
  }
  if (num === 1) {
    return {
      label: isDay ? 'Nắng nhẹ, ít mây' : 'Ít mây',
      icon: isDay ? 'cloud-sun' : 'moon',
      category: 'clear',
    };
  }
  if (num === 2) {
    return {
      label: 'Có mây rải rác',
      icon: isDay ? 'cloud-sun' : 'cloud',
      category: 'cloudy',
    };
  }
  if (num === 3) {
    return {
      label: 'Nhiều mây',
      icon: 'cloud',
      category: 'cloudy',
    };
  }
  if (num === 45 || num === 48) {
    return {
      label: 'Có sương mù',
      icon: 'cloud-fog',
      category: 'fog',
    };
  }
  if ([51, 53, 55, 56, 57].includes(num)) {
    return {
      label: 'Mưa phùn nhẹ',
      icon: 'cloud-drizzle',
      category: 'rain',
    };
  }
  if ([61, 80].includes(num)) {
    return {
      label: 'Mưa rào nhẹ',
      icon: 'cloud-rain',
      category: 'rain',
    };
  }
  if ([63, 66, 81].includes(num)) {
    return {
      label: 'Mưa vừa',
      icon: 'cloud-rain',
      category: 'rain',
    };
  }
  if ([65, 67, 82].includes(num)) {
    return {
      label: 'Mưa to',
      icon: 'cloud-rain',
      category: 'heavy-rain',
    };
  }
  if ([95, 96, 99].includes(num)) {
    return {
      label: 'Có mưa giông',
      icon: 'cloud-lightning',
      category: 'storm',
    };
  }
  return {
    label: 'Có mây',
    icon: 'cloud',
    category: 'cloudy',
  };
};

const buildTravelAdvice = (category, temp, rainChance = 0) => {
  if (category === 'storm' || category === 'heavy-rain') {
    return 'Thời tiết đang có mưa lớn hoặc giông. Bạn nên hạn chế di chuyển ngoài trời, ưu tiên nghỉ dưỡng tại resort, spa hoặc thưởng thức ẩm thực trong nhà.';
  }
  if (category === 'rain' || rainChance >= 65) {
    return 'Khả năng có mưa trong ngày. Nên mang theo ô hoặc áo mưa mỏng và sắp xếp linh hoạt các điểm tham quan có mái che.';
  }
  if (category === 'fog') {
    return 'Trời có sương mù nhẹ, khung cảnh rất thơ mộng để chụp ảnh. Lưu ý di chuyển cẩn thận và giữ ấm nếu đi vào sáng sớm.';
  }
  if (temp <= 18) {
    return 'Tiết trời mát lạnh, rất dễ chịu để dạo chơi và thưởng thức món nóng. Bạn nhớ chuẩn bị thêm áo khoác giữ ấm.';
  }
  if (temp >= 33) {
    return 'Trời nắng khá nóng. Nên ưu tiên tham quan vào sáng sớm hoặc chiều muộn, chuẩn bị mũ, kính râm, kem chống nắng và uống đủ nước.';
  }
  return 'Thời tiết khô ráo và dễ chịu, rất thuận lợi cho các hoạt động tham quan ngoài trời, check-in phong cảnh và khám phá địa phương.';
};

const getWeatherByCoords = async (latitude, longitude) => {
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);

  if (isNaN(lat) || isNaN(lng)) {
    throw new Error('Toa do viDo/kinhDo khong hop le');
  }

  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  const response = await axios.get(OPEN_METEO_URL, {
    params: {
      latitude: lat,
      longitude: lng,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Asia/Ho_Chi_Minh',
      forecast_days: 5,
    },
    timeout: 8000,
  });

  const payload = response.data || {};
  const cur = payload.current || {};
  const daily = payload.daily || {};

  const isDay = cur.is_day !== 0;
  const currentMeta = mapWeatherCode(cur.weather_code, isDay);
  const currentTemp = cur.temperature_2m !== undefined ? Math.round(cur.temperature_2m) : null;
  const todayRainChance = Array.isArray(daily.precipitation_probability_max)
    ? Number(daily.precipitation_probability_max[0] || 0)
    : 0;

  const dailyList = Array.isArray(daily.time)
    ? daily.time.map((dateStr, idx) => {
        const dayMeta = mapWeatherCode(daily.weather_code?.[idx], true);
        return {
          date: dateStr,
          tempMin: daily.temperature_2m_min?.[idx] !== undefined ? Math.round(daily.temperature_2m_min[idx]) : null,
          tempMax: daily.temperature_2m_max?.[idx] !== undefined ? Math.round(daily.temperature_2m_max[idx]) : null,
          rainChance: daily.precipitation_probability_max?.[idx] !== undefined
            ? Number(daily.precipitation_probability_max[idx])
            : 0,
          weatherCode: daily.weather_code?.[idx] ?? 0,
          label: dayMeta.label,
          icon: dayMeta.icon,
        };
      })
    : [];

  const result = {
    source: 'Open-Meteo',
    updatedAt: cur.time || new Date().toISOString(),
    current: {
      temperature: currentTemp,
      apparentTemperature: cur.apparent_temperature !== undefined ? Math.round(cur.apparent_temperature) : currentTemp,
      humidity: cur.relative_humidity_2m !== undefined ? Math.round(cur.relative_humidity_2m) : null,
      windSpeed: cur.wind_speed_10m !== undefined ? Math.round(cur.wind_speed_10m) : null,
      isDay,
      weatherCode: cur.weather_code ?? 0,
      label: currentMeta.label,
      icon: currentMeta.icon,
      advice: buildTravelAdvice(currentMeta.category, currentTemp ?? 26, todayRainChance),
    },
    daily: dailyList,
  };

  weatherCache.set(cacheKey, {
    cachedAt: Date.now(),
    data: result,
  });

  return result;
};

module.exports = {
  getWeatherByCoords,
};
