// Context quản lý danh sách so sánh khách sạn và trạng thái mở/đóng các hộp thoại liên quan
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';

// Giới hạn tối đa số lượng khách sạn có thể so sánh đồng thời
const MAX_COMPARE_HOTELS = 3;

const HotelCompareContext = createContext(null);

// Trích xuất mã định danh khách sạn linh hoạt theo nhiều tên trường khác nhau từ API hoặc card
const resolveHotelId = (hotel) => {
  if (!hotel) return null;
  return hotel.maKhachSan || hotel.makhachsan || hotel.id || null;
};

// Chuẩn hóa đối tượng khách sạn về một cấu trúc thống nhất để hiển thị đồng bộ trong bảng so sánh
const normalizeHotelForCompare = (hotel) => {
  const maKhachSan = resolveHotelId(hotel);
  return {
    maKhachSan,
    ten: hotel.ten || hotel.title || hotel.name || 'Khách sạn',
    anhDaiDien: hotel.anhDaiDien || hotel.anh_dai_dien || hotel.image || '/images/vinh_ha_long.jpg',
    tenDiaDiem: hotel.tenDiaDiem || hotel.ten_dia_diem || '',
    tinhThanh: hotel.tinhThanh || hotel.tinhthanh || '',
    diaChi: hotel.diaChi || hotel.diachi || hotel.location || '',
    soSao: Number(hotel.soSao || hotel.sosao || 0),
    diemDanhGia: Number(hotel.diemDanhGia || hotel.diem_danh_gia || hotel.rating || 0),
    soDanhGia: Number(hotel.soDanhGia || hotel.so_danh_gia || hotel.reviews || 0),
    giaThamKhao: Number(hotel.giaThamKhao || hotel.giathamkhao || 0),
    donViTinh: hotel.donViTinh || hotel.donvitinh || '/đêm',
    diemNoiBat: hotel.diemNoiBat || hotel.diemnoibat || '',
    moTa: hotel.moTa || hotel.mota || '',
    bookingUrl: hotel.bookingUrl || hotel.booking_url || '',
    loaiHinh: Array.isArray(hotel.loaiHinh) ? hotel.loaiHinh : [],
    tienNghi: Array.isArray(hotel.tienNghi) ? hotel.tienNghi : [],
  };
};

export const HotelCompareProvider = ({ children }) => {
  // Danh sách các khách sạn đang được chọn để so sánh
  const [compareList, setCompareList] = useState([]);
  // Trạng thái đóng/mở hộp thoại bảng so sánh chi tiết
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Trạng thái đóng/mở hộp thoại chọn nhanh thêm khách sạn
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  // Thông báo nhắc nhở ngắn (ví dụ: vượt quá giới hạn tối đa hoặc chưa đủ 2 khách sạn)
  const [limitNotice, setLimitNotice] = useState('');
  // Lưu ID bộ hẹn giờ để tự động ẩn thông báo nhắc nhở
  const timerRef = useRef(null);

  // Hiển thị thông báo tạm thời trong 3.2 giây, xóa bộ hẹn giờ cũ nếu có thông báo mới đè lên
  const showNotice = useCallback((message) => {
    setLimitNotice(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setLimitNotice('');
    }, 3200);
  }, []);

  // Dọn dẹp bộ hẹn giờ khi Provider bị gỡ bỏ để tránh rò rỉ bộ nhớ
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Kiểm tra một khách sạn (truyền vào object hoặc mã ID) đã có trong danh sách so sánh hay chưa
  const isCompared = useCallback(
    (hotelOrId) => {
      const targetId = typeof hotelOrId === 'object' ? resolveHotelId(hotelOrId) : hotelOrId;
      if (!targetId) return false;
      return compareList.some((item) => item.maKhachSan === targetId);
    },
    [compareList]
  );

  // Thêm khách sạn vào danh sách so sánh nếu chưa có, hoặc gỡ ra nếu đã tồn tại
  const toggleCompare = useCallback(
    (hotel) => {
      const id = resolveHotelId(hotel);
      if (!id) return;

      setCompareList((prev) => {
        const exists = prev.some((item) => item.maKhachSan === id);
        if (exists) {
          const next = prev.filter((item) => item.maKhachSan !== id);
          // Tự động đóng bảng so sánh nếu số khách sạn còn lại ít hơn 2
          if (next.length < 2) setIsModalOpen(false);
          setLimitNotice('');
          return next;
        }
        // Chặn thêm mới và báo cho người dùng khi đã chạm ngưỡng tối đa
        if (prev.length >= MAX_COMPARE_HOTELS) {
          showNotice(`Chỉ có thể so sánh tối đa ${MAX_COMPARE_HOTELS} khách sạn cùng lúc.`);
          return prev;
        }
        setLimitNotice('');
        return [...prev, normalizeHotelForCompare(hotel)];
      });
    },
    [showNotice]
  );

  // Xóa một khách sạn cụ thể khỏi danh sách so sánh theo mã khách sạn
  const removeCompare = useCallback((hotelId) => {
    setCompareList((prev) => {
      const next = prev.filter((item) => item.maKhachSan !== hotelId);
      if (next.length < 2) setIsModalOpen(false);
      return next;
    });
    setLimitNotice('');
  }, []);

  // Xóa sạch danh sách so sánh và đóng toàn bộ các hộp thoại liên quan
  const clearCompare = useCallback(() => {
    setCompareList([]);
    setIsModalOpen(false);
    setIsPickerOpen(false);
    setLimitNotice('');
  }, []);

  // Mở bảng so sánh chi tiết (yêu cầu chọn đủ tối thiểu 2 khách sạn)
  const openCompareModal = useCallback(() => {
    if (compareList.length < 2) {
      showNotice('Vui lòng chọn ít nhất 2 khách sạn để bắt đầu so sánh.');
      return;
    }
    setIsPickerOpen(false);
    setIsModalOpen(true);
  }, [compareList.length, showNotice]);

  // Đóng bảng so sánh chi tiết
  const closeCompareModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  // Mở hộp thoại chọn thêm khách sạn (đồng thời đóng bảng so sánh nếu đang mở)
  const openPickerModal = useCallback(() => {
    setIsModalOpen(false);
    setIsPickerOpen(true);
  }, []);

  // Đóng hộp thoại chọn thêm khách sạn
  const closePickerModal = useCallback(() => {
    setIsPickerOpen(false);
  }, []);

  const value = {
    compareList,
    maxCompare: MAX_COMPARE_HOTELS,
    isModalOpen,
    isPickerOpen,
    limitNotice,
    isCompared,
    toggleCompare,
    removeCompare,
    clearCompare,
    openCompareModal,
    closeCompareModal,
    openPickerModal,
    closePickerModal,
  };

  return (
    <HotelCompareContext.Provider value={value}>
      {children}
    </HotelCompareContext.Provider>
  );
};

// Custom hook dùng để lấy dữ liệu và các hàm thao tác so sánh khách sạn trong component con
export const useHotelCompare = () => {
  const ctx = useContext(HotelCompareContext);
  if (!ctx) {
    throw new Error('useHotelCompare must be used inside HotelCompareProvider');
  }
  return ctx;
};

export default HotelCompareContext;
