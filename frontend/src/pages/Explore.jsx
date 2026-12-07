import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Footer from '../components/Footer';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import ExploreTabs from '../components/explore/ExploreTabs';
import DestinationsView from '../components/explore/DestinationsView';
import HotelsView from '../components/explore/HotelsView';

// Trang Khám phá: hiển thị danh sách địa danh tiêu biểu và khách sạn/khu nghỉ dưỡng,
// đồng bộ tab đang chọn cùng bộ lọc tìm kiếm với tham số trên URL.
const Explore = ({ defaultTab = 'destinations' }) => {
  // Quản lý tham số query trên URL (tab, search, category) và lấy thông tin người dùng hiện tại
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  // Xác định tab đang hoạt động từ URL; nếu không hợp lệ thì dùng defaultTab
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam === 'hotels' ? 'hotels' : (tabParam === 'destinations' ? 'destinations' : defaultTab);

  // Lấy giá trị tìm kiếm và danh mục khởi tạo từ URL (ví dụ khi điều hướng từ Trang chủ)
  const initialSearch = searchParams.get('search') || '';
  const initialCat = searchParams.get('category') || 'Tất cả';

  // State lưu trữ dữ liệu địa điểm, danh mục và khách sạn tải từ cơ sở dữ liệu
  const [destinations, setDestinations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [hotels, setHotels] = useState([]);

  // State theo dõi trạng thái đang tải cho từng tab riêng biệt
  const [loadingDestinations, setLoadingDestinations] = useState(true);
  const [loadingHotels, setLoadingHotels] = useState(true);

  // Chuyển đổi tab và cập nhật tham số ?tab= trên URL (dùng replace để không tạo thêm mục lịch sử trình duyệt)
  const handleTabChange = useCallback((newTab) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', newTab);
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Khóa phụ thuộc giúp tải lại dữ liệu khi người dùng đăng nhập/đăng xuất hoặc thay đổi sở thích cá nhân
  const userKey = user ? `${user.maNguoiDung}_${(user.soThich || []).join(',')}` : 'guest';

  // Tải đồng thời danh sách địa điểm và danh mục loại hình du lịch từ backend
  useEffect(() => {
    // Cờ kiểm tra component còn gắn trên DOM để tránh cập nhật state sau khi unmount
    let isMounted = true;
    setLoadingDestinations(true);

    Promise.all([
      api.locations.getAll().catch(() => []),
      api.locations.getCategories().catch(() => []),
    ]).then(([locData, catData]) => {
      if (!isMounted) return;

      if (Array.isArray(locData)) {
        setDestinations(locData);
      }
      if (Array.isArray(catData)) {
        setCategories(catData);
      }
      setLoadingDestinations(false);
    });

    return () => {
      isMounted = false;
    };
  }, [userKey]);

  // Tải danh sách khách sạn và khu nghỉ dưỡng từ backend
  useEffect(() => {
    let isMounted = true;
    setLoadingHotels(true);

    api.hotels
      .getAll()
      .then((data) => {
        if (!isMounted) return;
        if (Array.isArray(data)) {
          setHotels(data);
        }
      })
      .catch(() => { })
      .finally(() => {
        if (isMounted) setLoadingHotels(false);
      });

    return () => {
      isMounted = false;
    };
  }, [userKey]);

  // Cập nhật cục bộ trạng thái yêu thích (wishlist) của khách sạn ngay sau khi người dùng tương tác
  const handleHotelWishlistChange = useCallback((hotelId, isFavorited) => {
    setHotels((prev) =>
      prev.map((h) =>
        (h.maKhachSan === hotelId || h.makhachsan === hotelId)
          ? { ...h, isFavorited, is_favorited: isFavorited }
          : h
      )
    );
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-slate-50 font-sans">
      <div className="flex-1 pt-24 sm:pt-28 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Thanh chuyển đổi giữa tab Địa danh và tab Khách sạn */}
          <ExploreTabs
            activeTab={activeTab}
            onTabChange={handleTabChange}
            destinationsCount={destinations.length}
            hotelsCount={hotels.length}
          />

          {/* Nội dung Tab 1: Danh sách 10 địa danh tiêu biểu và bộ lọc */}
          {activeTab === 'destinations' && (
            <DestinationsView
              destinations={destinations}
              categories={categories}
              loading={loadingDestinations}
              initialSearch={initialSearch}
              initialCategory={initialCat}
            />
          )}

          {/* Nội dung Tab 2: Danh sách khu nghỉ dưỡng và khách sạn */}
          {activeTab === 'hotels' && (
            <HotelsView
              hotels={hotels}
              categories={categories}
              loading={loadingHotels}
              onHotelWishlistChange={handleHotelWishlistChange}
            />
          )}
        </div>
      </div>
      {/* Chân trang */}
      <Footer />
    </div>
  );
};

export default Explore;
