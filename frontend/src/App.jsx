// Thành phần gốc định nghĩa bố cục tổng thể, hệ thống định tuyến và lớp phủ so sánh khách sạn
import React, { useEffect } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Explore from './pages/Explore';
import LocationDetail from './pages/LocationDetail';
import ServiceDetail from './pages/ServiceDetail';
import Wishlist from './pages/Wishlist';
import History from './pages/History';
import Login from './pages/Login';
import Register from './pages/Register';
import Admin from './pages/Admin';
import { useAuth } from './context/AuthContext';
import { HotelCompareProvider, useHotelCompare } from './context/HotelCompareContext';
import HotelCompareBar from './components/hotel/HotelCompareBar';
import HotelCompareModal from './components/hotel/HotelCompareModal';
import HotelComparePickerModal from './components/hotel/HotelComparePickerModal';
import './index.css';

// Component bảo vệ tuyến đường quản trị, chỉ cho phép tài khoản có vai trò Admin truy cập
function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  // Hiển thị màn hình chờ trong lúc đang kiểm tra token và hồ sơ người dùng
  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-sky-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Đang xác thực quyền quản trị...</p>
      </div>
    );
  }

  // Nếu chưa đăng nhập thì chuyển hướng sang trang đăng nhập kèm đường dẫn gốc để quay lại sau
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname, error: 'Vui lòng đăng nhập tài khoản Quản trị viên để truy cập trang này.' }}
      />
    );
  }

  // Nếu đã đăng nhập nhưng không phải Admin thì đẩy về trang chủ kèm thông báo không đủ quyền
  if (!isAdmin) {
    return <Navigate to="/" replace state={{ unauthorized: true, message: 'Bạn không có quyền truy cập vào trang quản trị (yêu cầu vai trò Admin).' }} />;
  }

  // Hợp lệ: hiển thị nội dung trang quản trị
  return children;
}

// Tập hợp các thành phần giao diện nổi toàn cục phục vụ tính năng so sánh khách sạn
function GlobalHotelCompareOverlays({ hidden }) {
  const {
    compareList,
    maxCompare,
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
  } = useHotelCompare();

  // Ẩn toàn bộ thanh và hộp thoại so sánh khi đang ở khu vực trang quản trị
  if (hidden) return null;

  return (
    <>
      {/* Thanh nổi cố định ở đáy màn hình hiển thị các khách sạn đang chọn so sánh */}
      <HotelCompareBar
        compareList={compareList}
        maxCompare={maxCompare}
        isModalOpen={isModalOpen}
        isPickerOpen={isPickerOpen}
        limitNotice={limitNotice}
        onRemove={removeCompare}
        onClear={clearCompare}
        onOpenCompare={openCompareModal}
        onOpenPicker={openPickerModal}
      />
      {/* Hộp thoại cho phép tìm và chọn nhanh thêm khách sạn vào danh sách so sánh */}
      <HotelComparePickerModal
        isOpen={isPickerOpen}
        compareList={compareList}
        maxCompare={maxCompare}
        isCompared={isCompared}
        onToggleCompare={toggleCompare}
        onOpenCompare={openCompareModal}
        onClose={closePickerModal}
      />
      {/* Hộp thoại hiển thị bảng đối chiếu chi tiết giữa các khách sạn đã chọn */}
      <HotelCompareModal
        isOpen={isModalOpen}
        hotels={compareList}
        onClose={closeCompareModal}
        onRemoveHotel={removeCompare}
      />
    </>
  );
}

// Bố cục chính của ứng dụng, tự động chuyển đổi giữa giao diện người dùng và giao diện toàn màn hình cho Admin
function MainLayout() {
  const location = useLocation();
  const { isAuthenticated, isAdmin, loading } = useAuth();
  // Kiểm tra đường dẫn hiện tại có thuộc khu vực quản trị hay không
  const isAdminPath = location.pathname.startsWith('/admin');
  // Chỉ dùng bố cục riêng cho Admin khi người dùng đã được xác thực đúng quyền Admin
  const showAdminLayout = isAdminPath && !loading && isAuthenticated && isAdmin;

  return (
    <div className={showAdminLayout ? "h-screen w-full overflow-hidden" : "min-h-screen flex flex-col bg-slate-50"}>
      {/* Ẩn thanh điều hướng công khai khi đang hiển thị bảng điều khiển quản trị */}
      {!showAdminLayout && <Navbar />}
      <main className={showAdminLayout ? "h-full w-full overflow-hidden" : "flex-1 flex flex-col"}>
        {/* Khai báo bảng định tuyến cho tất cả các trang của ứng dụng */}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          {/* Đường dẫn tắt mở thẳng tab khách sạn trong trang Khám phá */}
          <Route path="/hotels" element={<Explore defaultTab="hotels" />} />
          <Route path="/location/:id" element={<LocationDetail />} />
          <Route path="/service/:type/:id" element={<ServiceDetail />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/history" element={<History />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <Admin />
              </AdminRoute>
            }
          />
          {/* Có thể bổ sung thêm các tuyến đường mới tại đây sau này */}
        </Routes>
      </main>
      {/* Hiển thị thanh và hộp thoại so sánh khách sạn ở mọi trang ngoại trừ trang quản trị */}
      <GlobalHotelCompareOverlays hidden={isAdminPath} />
    </div>
  );
}

// Bọc MainLayout trong HotelCompareProvider để chia sẻ trạng thái so sánh khách sạn xuyên suốt các trang
function App() {
  return (
    <HotelCompareProvider>
      <MainLayout />
    </HotelCompareProvider>
  );
}

export default App;
