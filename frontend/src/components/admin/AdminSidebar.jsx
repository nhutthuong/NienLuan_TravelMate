// Thanh điều hướng bên trái (sidebar) của trang quản trị, hỗ trợ thu gọn/mở rộng
import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Camera,
  Hotel,
  MessageSquare,
  Users,
  BarChart3,
  Home,
  Menu
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const AdminSidebar = ({
  activeTab,
  setActiveTab,
  setSearchQuery,
  isSidebarCollapsed,
  setIsSidebarCollapsed,
  destinationsCount,
  checkInsCount,
  servicesCount,
  reviewsCount,
  usersCount,
  flaggedReviewsCount
}) => {
  // Lấy thông tin quản trị viên đang đăng nhập và thiết lập giá trị mặc định nếu thiếu
  const { user } = useAuth();
  const adminName = user?.hoTen || 'Quản trị viên TravelMate';
  const adminEmail = user?.email || 'admin@travelmate.com';
  const adminInitial = adminName.trim().charAt(0).toUpperCase() || 'A';

  // Chuyển tab quản trị và đặt lại ô tìm kiếm về rỗng để tránh giữ bộ lọc cũ
  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setSearchQuery('');
  };

  return (
    <aside
      className={`h-screen sticky top-0 bg-gradient-to-b from-sky-800 via-sky-700 to-sky-900 text-white flex flex-col justify-between shrink-0 transition-all duration-300 z-40 shadow-xl select-none overflow-hidden ${isSidebarCollapsed ? 'w-20' : 'w-64'
        }`}
    >
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Phần đầu sidebar: logo thương hiệu và nút thu gọn hoặc mở rộng menu */}
        <div className="h-20 shrink-0 flex items-center justify-between px-4 border-b border-white/10 relative">
          {!isSidebarCollapsed ? (
            <>
              <Link to="/" className="flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity">
                <img
                  src="/traveler_filled_white.png"
                  alt="TravelMate"
                  className="w-7 h-7 object-contain drop-shadow-sm shrink-0"
                />
                <div>
                  <span className="text-lg font-bold font-heading tracking-wide block leading-none">
                    Travel<span className="text-sky-200">Mate</span>
                  </span>
                  <span className="text-[10px] text-sky-200 font-mono uppercase tracking-wider font-semibold">
                    Admin Portal
                  </span>
                </div>
              </Link>
              <button
                onClick={() => setIsSidebarCollapsed(true)}
                className="p-1.5 rounded-lg text-sky-200 hover:text-white hover:bg-white/10 transition-colors"
                title="Thu gọn menu"
              >
                <Menu size={18} />
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsSidebarCollapsed(false)}
              className="w-10 h-10 mx-auto rounded-xl bg-white/10 hover:bg-white/20 p-1 flex items-center justify-center shadow-md transition-all active:scale-95 group relative border border-white/20"
              title="Mở rộng menu quản trị"
            >
              <img src="/favicon.png" alt="TravelMate" className="w-6 h-6 object-contain group-hover:hidden drop-shadow-sm" />
              <Menu size={20} className="text-white hidden group-hover:block" />
            </button>
          )}
        </div>

        {/* Danh sách các mục điều hướng quản lý nghiệp vụ */}
        <div className="p-4 space-y-1.5 flex-1 overflow-y-auto">
          <div className={`px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-sky-200/80 ${isSidebarCollapsed ? 'text-center' : ''}`}>
            {isSidebarCollapsed ? '---' : 'Quản Lý Nghiệp Vụ'}
          </div>

          {/* Mục 1: Quản lý 10 địa danh nhận diện AI */}
          <button
            onClick={() => handleTabChange('destinations')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'destinations'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="10 Địa danh ResNet50"
          >
            <MapPin size={20} className={activeTab === 'destinations' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>10 Địa Danh AI</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-mono ${activeTab === 'destinations' ? 'bg-sky-100 text-sky-800' : 'bg-white/15 text-white'
                  }`}>
                  {destinationsCount}
                </span>
              </div>
            )}
          </button>

          {/* Mục 2: Quản lý các điểm check-in và tham quan */}
          <button
            onClick={() => handleTabChange('checkins')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'checkins'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="Điểm Check-in & Tham quan"
          >
            <Camera size={20} className={activeTab === 'checkins' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>Điểm Check-in</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-mono ${activeTab === 'checkins' ? 'bg-sky-100 text-sky-800' : 'bg-white/15 text-white'
                  }`}>
                  {checkInsCount}
                </span>
              </div>
            )}
          </button>

          {/* Mục 3: Quản lý danh sách khách sạn */}
          <button
            onClick={() => handleTabChange('services')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'services'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="Khách sạn"
          >
            <Hotel size={20} className={activeTab === 'services' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>Khách sạn</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-mono ${activeTab === 'services' ? 'bg-sky-100 text-sky-800' : 'bg-white/15 text-white'
                  }`}>
                  {servicesCount}
                </span>
              </div>
            )}
          </button>

          {/* Mục 4: Kiểm duyệt đánh giá, bình luận (kèm huy hiệu số lượng nghi vấn spam nếu có) */}
          <button
            onClick={() => handleTabChange('reviews')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'reviews'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="Đánh giá, bình luận"
          >
            <MessageSquare size={20} className={activeTab === 'reviews' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>Đánh giá, bình luận</span>
                <div className="flex items-center gap-1.5">
                  {flaggedReviewsCount > 0 && (
                    <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-rose-500 text-white font-bold animate-pulse" title="Cần kiểm duyệt">
                      {flaggedReviewsCount}
                    </span>
                  )}
                  <span className={`px-2 py-0.5 text-xs rounded-full font-mono ${activeTab === 'reviews' ? 'bg-sky-100 text-sky-800' : 'bg-white/15 text-white'
                    }`}>
                    {reviewsCount}
                  </span>
                </div>
              </div>
            )}
          </button>

          {/* Mục 5: Quản lý tài khoản người dùng và phân quyền */}
          <button
            onClick={() => handleTabChange('users')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'users'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="Quản lý Người dùng"
          >
            <Users size={20} className={activeTab === 'users' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>Tài Khoản &amp; Quyền</span>
                <span className={`px-2 py-0.5 text-xs rounded-full font-mono ${activeTab === 'users' ? 'bg-sky-100 text-sky-800' : 'bg-white/15 text-white'
                  }`}>
                  {usersCount}
                </span>
              </div>
            )}
          </button>

          {/* Mục 6: Báo cáo thống kê hiệu suất nhận diện ResNet50 */}
          <button
            onClick={() => handleTabChange('analytics')}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 'analytics'
                ? 'bg-white text-sky-800 shadow-md font-bold'
                : 'text-sky-100 hover:text-white hover:bg-white/10'
              }`}
            title="Thống kê ResNet50"
          >
            <BarChart3 size={20} className={activeTab === 'analytics' ? 'text-sky-700' : 'text-sky-200'} />
            {!isSidebarCollapsed && (
              <div className="flex-1 text-left flex items-center justify-between">
                <span>Thống Kê AI</span>
                <span className={`px-1.5 py-0.5 text-[10px] rounded font-bold ${activeTab === 'analytics' ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-400/20 text-emerald-200'
                  }`}>
                  AI
                </span>
              </div>
            )}
          </button>

          {/* Nhóm liên kết quay lại giao diện người dùng */}
          <div className="pt-4 mt-4 border-t border-white/10">
            <div className={`px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-sky-200/80 ${isSidebarCollapsed ? 'text-center' : ''}`}>
              {isSidebarCollapsed ? '---' : 'Điều Hướng'}
            </div>
            <Link
              to="/"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-sky-100 hover:text-white hover:bg-white/10 transition-colors"
              title="Về Trang chủ người dùng"
            >
              <Home size={18} />
              {!isSidebarCollapsed && <span>Trang Chủ Khách</span>}
            </Link>
          </div>
        </div>
      </div>

      {/* Chân sidebar: hiển thị ảnh đại diện và thông tin tài khoản quản trị đang đăng nhập */}
      <div className="p-4 border-t border-white/10 bg-black/10 shrink-0">
        <div className="flex items-center gap-3">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={adminName}
              className="w-9 h-9 rounded-xl object-cover bg-white shrink-0 shadow border border-white/30"
            />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-white text-sky-800 font-bold flex items-center justify-center shrink-0 shadow">
              {adminInitial}
            </div>
          )}
          {!isSidebarCollapsed && (
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-white truncate" title={adminName}>{adminName}</p>
              <p className="text-[10px] text-sky-200 truncate" title={adminEmail}>{adminEmail}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default AdminSidebar;
