// Tiện ích ánh xạ, hiển thị và tự động gợi ý biểu tượng (icon) cho các tiện nghi khách sạn
import React from 'react';
import {
  Sparkles,
  Waves,
  Flower2,
  Umbrella,
  Flame,
  Utensils,
  Wine,
  Car,
  Bath,
  Coffee,
  CupSoda,
  Snowflake,
  Shirt,
  Wifi,
  BedDouble,
  ShieldCheck,
} from 'lucide-react';

// Danh sách các tùy chọn biểu tượng tiện nghi khách sạn kèm nhãn hiển thị và màu sắc đại diện
export const AMENITY_ICON_OPTIONS = [
  { key: 'sparkles', label: 'Nổi bật', Component: Sparkles, colorClass: 'text-amber-500' },
  { key: 'waves', label: 'Hồ bơi / Bể sục', Component: Waves, colorClass: 'text-sky-600' },
  { key: 'flower', label: 'Spa / Thảo mộc', Component: Flower2, colorClass: 'text-pink-500' },
  { key: 'umbrella', label: 'Bãi biển riêng', Component: Umbrella, colorClass: 'text-cyan-600' },
  { key: 'flame', label: 'Khoáng nóng / Xông hơi', Component: Flame, colorClass: 'text-orange-500' },
  { key: 'utensils', label: 'Nhà hàng / Ẩm thực', Component: Utensils, colorClass: 'text-rose-600' },
  { key: 'coffee', label: 'Bữa sáng / Buffet', Component: Coffee, colorClass: 'text-amber-700' },
  { key: 'cup-soda', label: 'Trà chiều / Đồ uống', Component: CupSoda, colorClass: 'text-teal-600' },
  { key: 'wine', label: 'Quầy bar / Lounge', Component: Wine, colorClass: 'text-purple-600' },
  { key: 'bath', label: 'Bồn tắm / Jacuzzi', Component: Bath, colorClass: 'text-blue-600' },
  { key: 'car', label: 'Bãi đậu xe / Đưa đón', Component: Car, colorClass: 'text-slate-700' },
  { key: 'snowflake', label: 'Máy lạnh / Điều hòa', Component: Snowflake, colorClass: 'text-sky-500' },
  { key: 'shirt', label: 'Giặt ủi / Dọn phòng', Component: Shirt, colorClass: 'text-indigo-500' },
  { key: 'wifi', label: 'Wi-Fi tốc độ cao', Component: Wifi, colorClass: 'text-emerald-600' },
  { key: 'bed', label: 'Phòng nghỉ / View đẹp', Component: BedDouble, colorClass: 'text-amber-600' },
  { key: 'shield', label: 'An ninh / Két sắt', Component: ShieldCheck, colorClass: 'text-emerald-700' },
];

// Chuyển danh sách thành bản đồ tra cứu nhanh theo khóa biểu tượng
const AMENITY_ICON_MAP = AMENITY_ICON_OPTIONS.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});

// Trả về metadata của biểu tượng tiện nghi; dự phòng bằng 'sparkles' khi khóa không tồn tại
export const getAmenityIconMeta = (iconName) => {
  const key = typeof iconName === 'string' ? iconName.trim().toLowerCase() : 'sparkles';
  return AMENITY_ICON_MAP[key] || AMENITY_ICON_MAP.sparkles;
};

// Render component biểu tượng tiện nghi với lớp CSS tùy biến và màu sắc đi kèm
export const renderAmenityIcon = (iconName, className = 'w-4 h-4') => {
  const meta = getAmenityIconMeta(iconName);
  const IconComponent = meta.Component;
  return <IconComponent className={`${className} ${meta.colorClass} shrink-0`} />;
};

// Bộ quy tắc đối chiếu từ khóa để tự động chọn biểu tượng phù hợp theo tên tiện nghi
const AMENITY_KEYWORD_RULES = [
  { key: 'waves', keywords: ['hồ bơi', 'bể bơi', 'vô cực', 'bơi lội'] },
  { key: 'bath', keywords: ['bồn tắm', 'jacuzzi', 'bể sục', 'ngâm khoáng'] },
  { key: 'flower', keywords: ['spa', 'trị liệu', 'thảo mộc', 'massage', 'xoa bóp', 'chăm sóc'] },
  { key: 'umbrella', keywords: ['bãi biển', 'biển riêng', 'ghế tắm nắng', 'dù biển'] },
  { key: 'flame', keywords: ['khoáng nóng', 'suối khoáng', 'xông hơi', 'sauna', 'lò sưởi'] },
  { key: 'wine', keywords: ['quầy bar', 'bar', 'cocktail', 'rượu', 'lounge', 'rooftop'] },
  { key: 'cup-soda', keywords: ['trà chiều', 'bánh ngọt', 'đồ uống', 'minibar', 'nước giải khát'] },
  { key: 'coffee', keywords: ['bữa sáng', 'buffet', 'cà phê', 'cafe', 'điểm tâm'] },
  { key: 'utensils', keywords: ['nhà hàng', 'fine dining', 'ẩm thực', 'ăn uống', 'hải sản', 'bếp'] },
  { key: 'car', keywords: ['đậu xe', 'đỗ xe', 'gửi xe', 'đưa đón', 'sân bay', 'xe riêng', 'thuê xe', 'xe đạp'] },
  { key: 'snowflake', keywords: ['máy lạnh', 'điều hòa', 'làm mát', 'quạt'] },
  { key: 'shirt', keywords: ['giặt ủi', 'giặt là', 'ủi đồ', 'dọn phòng', 'giặt sấy'] },
  { key: 'wifi', keywords: ['wifi', 'wi-fi', 'internet', 'mạng'] },
  { key: 'bed', keywords: ['phòng nghỉ', 'ban công', 'view biển', 'view núi', 'giường', 'suite', 'villa', 'biệt thự'] },
  { key: 'shield', keywords: ['an ninh', 'bảo vệ', 'két sắt', 'lễ tân 24', 'camera'] },
];

// Gợi ý khóa biểu tượng phù hợp dựa trên nội dung văn bản của tiện nghi
export const suggestAmenityIcon = (text) => {
  if (!text || typeof text !== 'string') return 'sparkles';
  const normalized = text.trim().toLowerCase();
  if (!normalized) return 'sparkles';

  // Trả về khóa đầu tiên có từ khóa xuất hiện trong chuỗi đầu vào
  for (const rule of AMENITY_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.key;
    }
  }
  return 'sparkles';
};
