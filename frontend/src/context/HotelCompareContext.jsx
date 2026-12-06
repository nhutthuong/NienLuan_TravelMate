import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';

const MAX_COMPARE_HOTELS = 3;

const HotelCompareContext = createContext(null);

const resolveHotelId = (hotel) => {
  if (!hotel) return null;
  return hotel.maKhachSan || hotel.makhachsan || hotel.id || null;
};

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
  const [compareList, setCompareList] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [limitNotice, setLimitNotice] = useState('');
  const timerRef = useRef(null);

  const showNotice = useCallback((message) => {
    setLimitNotice(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setLimitNotice('');
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isCompared = useCallback(
    (hotelOrId) => {
      const targetId = typeof hotelOrId === 'object' ? resolveHotelId(hotelOrId) : hotelOrId;
      if (!targetId) return false;
      return compareList.some((item) => item.maKhachSan === targetId);
    },
    [compareList]
  );

  const toggleCompare = useCallback(
    (hotel) => {
      const id = resolveHotelId(hotel);
      if (!id) return;

      setCompareList((prev) => {
        const exists = prev.some((item) => item.maKhachSan === id);
        if (exists) {
          const next = prev.filter((item) => item.maKhachSan !== id);
          if (next.length < 2) setIsModalOpen(false);
          setLimitNotice('');
          return next;
        }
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

  const removeCompare = useCallback((hotelId) => {
    setCompareList((prev) => {
      const next = prev.filter((item) => item.maKhachSan !== hotelId);
      if (next.length < 2) setIsModalOpen(false);
      return next;
    });
    setLimitNotice('');
  }, []);

  const clearCompare = useCallback(() => {
    setCompareList([]);
    setIsModalOpen(false);
    setIsPickerOpen(false);
    setLimitNotice('');
  }, []);

  const openCompareModal = useCallback(() => {
    if (compareList.length < 2) {
      showNotice('Vui lòng chọn ít nhất 2 khách sạn để bắt đầu so sánh.');
      return;
    }
    setIsPickerOpen(false);
    setIsModalOpen(true);
  }, [compareList.length, showNotice]);

  const closeCompareModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const openPickerModal = useCallback(() => {
    setIsModalOpen(false);
    setIsPickerOpen(true);
  }, []);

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

export const useHotelCompare = () => {
  const ctx = useContext(HotelCompareContext);
  if (!ctx) {
    throw new Error('useHotelCompare must be used inside HotelCompareProvider');
  }
  return ctx;
};

export default HotelCompareContext;
