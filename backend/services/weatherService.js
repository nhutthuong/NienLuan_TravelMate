// Dịch vụ tra cứu thời tiết hiện tại và dự báo 5 ngày từ Open-Meteo (kèm bộ nhớ đệm trong RAM)
const axios = require('axios');

// Địa chỉ API dự báo thời tiết miễn phí của Open-Meteo
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
// Thời gian sống của dữ liệu bộ nhớ đệm: 15 phút (tính theo mili-giây) để hạn chế gọi API lặp lại
const CACHE_TTL_MS = 15 * 60 * 1000;
// Bộ nhớ đệm lưu kết quả thời tiết theo khóa tọa độ đã làm tròn ('lat,lng' -> { cachedAt, data })
const weatherCache = new Map();

/**
 * Chuyển đổi mã thời tiết theo chuẩn WMO của Open-Meteo sang nhãn tiếng Việt,
 * tên biểu tượng hiển thị và nhóm trạng thái thời tiết.
 * @param {number|string} code - Mã thời tiết WMO
 * @param {boolean} isDay - Cờ xác định đang là ban ngày (true) hay ban đêm (false)
 * @returns {{label: string, icon: string, category: string}}
 */
const mapWeatherCode = (code, isDay = true) => {
  // Ép kiểu mã thời tiết sang số để so sánh chính xác
  const num = Number(code);
  // Mã 0: Trời quang hoàn toàn (thay đổi nhãn và icon theo ngày/đêm)
  if (num === 0) {
    return {
      label: isDay ? 'Trời quang đãng' : 'Trời quang mây',
      icon: isDay ? 'sun' : 'moon',
      category: 'clear',
    };
  }
  // Mã 1: Chủ yếu quang đãng, rất ít mây
  if (num === 1) {
    return {
      label: isDay ? 'Nắng nhẹ, ít mây' : 'Ít mây',
      icon: isDay ? 'cloud-sun' : 'moon',
      category: 'clear',
    };
  }
  // Mã 2: Có mây rải rác một phần bầu trời
  if (num === 2) {
    return {
      label: 'Có mây rải rác',
      icon: isDay ? 'cloud-sun' : 'cloud',
      category: 'cloudy',
    };
  }
  // Mã 3: Trời âm u, nhiều mây che phủ
  if (num === 3) {
    return {
      label: 'Nhiều mây',
      icon: 'cloud',
      category: 'cloudy',
    };
  }
  // Mã 45, 48: Sương mù hoặc sương mù đóng băng
  if (num === 45 || num === 48) {
    return {
      label: 'Có sương mù',
      icon: 'cloud-fog',
      category: 'fog',
    };
  }
  // Mã 51-57: Các mức độ mưa phùn nhẹ hoặc mưa phùn lạnh
  if ([51, 53, 55, 56, 57].includes(num)) {
    return {
      label: 'Mưa phùn nhẹ',
      icon: 'cloud-drizzle',
      category: 'rain',
    };
  }
  // Mã 61, 80: Mưa nhẹ hoặc mưa rào nhẹ
  if ([61, 80].includes(num)) {
    return {
      label: 'Mưa rào nhẹ',
      icon: 'cloud-rain',
      category: 'rain',
    };
  }
  // Mã 63, 66, 81: Mưa vừa
  if ([63, 66, 81].includes(num)) {
    return {
      label: 'Mưa vừa',
      icon: 'cloud-rain',
      category: 'rain',
    };
  }
  // Mã 65, 67, 82: Mưa to, mưa rào nặng hạt
  if ([65, 67, 82].includes(num)) {
    return {
      label: 'Mưa to',
      icon: 'cloud-rain',
      category: 'heavy-rain',
    };
  }
  // Mã 95, 96, 99: Dông sét hoặc mưa giông kèm mưa đá
  if ([95, 96, 99].includes(num)) {
    return {
      label: 'Có mưa giông',
      icon: 'cloud-lightning',
      category: 'storm',
    };
  }
  // Nhánh dự phòng cho các mã WMO ít gặp khác
  return {
    label: 'Có mây',
    icon: 'cloud',
    category: 'cloudy',
  };
};

/**
 * Sinh lời khuyên du lịch phù hợp dựa trên nhóm thời tiết, nhiệt độ hiện tại và xác suất mưa trong ngày.
 * Thứ tự ưu tiên cảnh báo: Mưa giông/mưa to -> Mưa thường hoặc xác suất mưa cao -> Sương mù -> Trời lạnh -> Trời nắng nóng -> Thời tiết đẹp mặc định.
 */
const buildTravelAdvice = (category, temp, rainChance = 0) => {
  // Ưu tiên cảnh báo cao nhất khi có giông bão hoặc mưa lớn
  if (category === 'storm' || category === 'heavy-rain') {
    return 'Thời tiết đang có mưa lớn hoặc giông. Bạn nên hạn chế di chuyển ngoài trời, ưu tiên nghỉ dưỡng tại resort, spa hoặc thưởng thức ẩm thực trong nhà.';
  }
  // Cảnh báo mang đồ đi mưa khi đang mưa hoặc xác suất mưa trong ngày từ 65% trở lên
  if (category === 'rain' || rainChance >= 65) {
    return 'Khả năng có mưa trong ngày. Nên mang theo ô hoặc áo mưa mỏng và sắp xếp linh hoạt các điểm tham quan có mái che.';
  }
  // Lưu ý tầm nhìn và giữ ấm khi có sương mù
  if (category === 'fog') {
    return 'Trời có sương mù nhẹ, khung cảnh rất thơ mộng để chụp ảnh. Lưu ý di chuyển cẩn thận và giữ ấm nếu đi vào sáng sớm.';
  }
  // Nhắc giữ ấm khi nhiệt độ từ 18 độ C trở xuống
  if (temp <= 18) {
    return 'Tiết trời mát lạnh, rất dễ chịu để dạo chơi và thưởng thức món nóng. Bạn nhớ chuẩn bị thêm áo khoác giữ ấm.';
  }
  // Nhắc chống nắng và bổ sung nước khi nhiệt độ từ 33 độ C trở lên
  if (temp >= 33) {
    return 'Trời nắng khá nóng. Nên ưu tiên tham quan vào sáng sớm hoặc chiều muộn, chuẩn bị mũ, kính râm, kem chống nắng và uống đủ nước.';
  }
  // Trường hợp còn lại: thời tiết ôn hòa, thuận lợi cho hoạt động ngoài trời
  return 'Thời tiết khô ráo và dễ chịu, rất thuận lợi cho các hoạt động tham quan ngoài trời, check-in phong cảnh và khám phá địa phương.';
};

/**
 * Lấy thông tin thời tiết hiện tại và dự báo 5 ngày theo cặp tọa độ (vĩ độ, kinh độ).
 * Áp dụng cơ chế bộ nhớ đệm trong 15 phút theo tọa độ làm tròn 3 chữ số thập phân (~111m).
 * @param {number|string} latitude - Vĩ độ
 * @param {number|string} longitude - Kinh độ
 * @returns {Promise<Object>} Dữ liệu thời tiết đã chuẩn hóa cho frontend
 */
const getWeatherByCoords = async (latitude, longitude) => {
  // Chuyển đổi vĩ độ và kinh độ sang số thực
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);

  // Kiểm tra tính hợp lệ của tọa độ trước khi gọi API ngoài
  if (isNaN(lat) || isNaN(lng)) {
    throw new Error('Toa do viDo/kinhDo khong hop le');
  }

  // Tạo khóa cache bằng cách làm tròn tọa độ đến 3 chữ số thập phân (~111 m) để các điểm sát nhau dùng chung cache
  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = weatherCache.get(cacheKey);
  // Nếu có bản ghi trong cache và chưa quá hạn TTL (15 phút) thì trả về ngay, không cần gọi lại Open-Meteo
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  // Gọi Open-Meteo API lấy các chỉ số thời tiết hiện tại và dự báo 5 ngày theo múi giờ Việt Nam
  const response = await axios.get(OPEN_METEO_URL, {
    params: {
      latitude: lat,
      longitude: lng,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'Asia/Ho_Chi_Minh',
      forecast_days: 5,
    },
    // Giới hạn thời gian chờ 8 giây tránh treo yêu cầu khi dịch vụ bên thứ ba phản hồi chậm
    timeout: 8000,
  });

  // Trích xuất khối dữ liệu chung, dữ liệu hiện tại (current) và dữ liệu từng ngày (daily) với giá trị mặc định an toàn
  const payload = response.data || {};
  const cur = payload.current || {};
  const daily = payload.daily || {};

  // Xác định ban ngày/ban đêm (Open-Meteo trả 0 cho ban đêm, 1 cho ban ngày)
  const isDay = cur.is_day !== 0;
  // Ánh xạ mã thời tiết hiện tại sang nhãn, icon và nhóm thời tiết
  const currentMeta = mapWeatherCode(cur.weather_code, isDay);
  // Làm tròn nhiệt độ hiện tại sang số nguyên (nếu thiếu dữ liệu thì để null)
  const currentTemp = cur.temperature_2m !== undefined ? Math.round(cur.temperature_2m) : null;
  // Lấy xác suất mưa cao nhất của ngày hôm nay (phần tử đầu tiên idx = 0) để kết hợp sinh lời khuyên
  const todayRainChance = Array.isArray(daily.precipitation_probability_max)
    ? Number(daily.precipitation_probability_max[0] || 0)
    : 0;

  // Chuyển đổi các mảng song song theo ngày của Open-Meteo thành danh sách đối tượng dự báo dễ dùng
  const dailyList = Array.isArray(daily.time)
    ? daily.time.map((dateStr, idx) => {
        // Dự báo theo ngày luôn dùng biểu tượng ban ngày (isDay = true)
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

  // Tổng hợp đối tượng kết quả hoàn chỉnh gồm nguồn dữ liệu, thời điểm cập nhật, thời tiết hiện tại và dự báo 5 ngày
  const result = {
    source: 'Open-Meteo',
    updatedAt: cur.time || new Date().toISOString(),
    current: {
      temperature: currentTemp,
      // Nếu thiếu nhiệt độ cảm nhận thì dùng chính nhiệt độ thực tế làm giá trị thay thế
      apparentTemperature: cur.apparent_temperature !== undefined ? Math.round(cur.apparent_temperature) : currentTemp,
      humidity: cur.relative_humidity_2m !== undefined ? Math.round(cur.relative_humidity_2m) : null,
      windSpeed: cur.wind_speed_10m !== undefined ? Math.round(cur.wind_speed_10m) : null,
      isDay,
      weatherCode: cur.weather_code ?? 0,
      label: currentMeta.label,
      icon: currentMeta.icon,
      // Nếu thiếu currentTemp thì tạm dùng 26 độ C làm giá trị trung tính khi tạo lời khuyên du lịch
      advice: buildTravelAdvice(currentMeta.category, currentTemp ?? 26, todayRainChance),
    },
    daily: dailyList,
  };

  // Lưu kết quả mới vào bộ nhớ đệm kèm dấu thời gian hiện tại
  weatherCache.set(cacheKey, {
    cachedAt: Date.now(),
    data: result,
  });

  return result;
};

// Xuất hàm tra cứu thời tiết theo tọa độ
module.exports = {
  getWeatherByCoords,
};
