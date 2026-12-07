// Thanh điều hướng chính (Navbar) của ứng dụng TravelMate:
// hiển thị logo, các liên kết trang, menu tài khoản, menu di động và các modal hồ sơ / sở thích
import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PreferencesModal from './PreferencesModal';
import ProfileModal from './ProfileModal';
import {
  Sparkles,
  Heart,
  History,
  Shield,
  LogOut,
  ChevronDown,
  Menu,
  X,
  User as UserIcon,
} from 'lucide-react';

// Chuẩn hóa đường dẫn ảnh đại diện: giữ nguyên URL đầy đủ (http/https/data)
// và tự động ghép địa chỉ gốc backend đối với đường dẫn tương đối
const resolveAvatarUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const backendBase = apiBase.replace(/\/api\/?$/, '');
  return `${backendBase}${url.startsWith('/') ? '' : '/'}${url}`;
};

const Navbar = () => {
  // Các state quản lý trạng thái cuộn trang, menu di động, dropdown tài khoản và 2 modal
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isPrefModalOpen, setIsPrefModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Lấy thông tin đăng nhập, quyền quản trị và hàm đăng xuất từ AuthContext
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // Tham chiếu đến khối dropdown tài khoản để phát hiện thao tác nhấn chuột ra ngoài
  const dropdownRef = useRef(null);

  // Chỉ hiển thị header nền trong suốt khi đang ở đầu trang chủ; các trường hợp khác dùng nền trắng đặc
  const isHomePage = location.pathname === '/';
  const isSolid = !isHomePage || isScrolled;

  // Theo dõi vị trí cuộn dọc của trang để chuyển đổi giao diện header khi cuộn quá 50px
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Tự động đóng menu tài khoản khi người dùng nhấn chuột ra ngoài vùng dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Tự động gợi ý mở modal chọn sở thích một lần duy nhất cho người dùng mới chưa chọn sở thích
  useEffect(() => {
    if (isAuthenticated && user && (!user.soThich || user.soThich.length === 0)) {
      const prompted = localStorage.getItem(`pref_prompted_${user.maNguoiDung}`);
      if (!prompted) {
        setIsPrefModalOpen(true);
        localStorage.setItem(`pref_prompted_${user.maNguoiDung}`, 'true');
      }
    }
  }, [isAuthenticated, user]);

  // Xử lý đăng xuất: đóng menu thả xuống, xóa phiên đăng nhập và quay về trang chủ
  const handleLogout = () => {
    setIsUserDropdownOpen(false);
    logout();
    navigate('/');
  };

  return (
    <>
      {/* Thanh header cố định ở đầu trang, tự động đổi màu nền và chiều cao theo trạng thái cuộn */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          isSolid ? 'bg-white shadow-md' : 'bg-transparent'
        }`}
      >
        <div
          className={`max-w-7xl mx-auto px-6 flex justify-between items-center transition-all duration-300 ${
            isScrolled ? 'h-20' : 'h-24'
          }`}
        >
          {/* Logo và tên thương hiệu TravelMate */}
          <Link to="/" className="flex items-center gap-2.5 group transition-all active:scale-95 py-2">
            <img
              src={isSolid ? '/traveler_filled.png' : '/traveler_filled_white.png'}
              alt="TravelMate Emblem"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain transition-transform duration-300 group-hover:scale-105 drop-shadow-sm"
            />
            <span
              className={`text-2xl sm:text-[26px] font-heading font-extrabold tracking-tight transition-colors duration-300 ${
                isSolid ? 'text-sky-900' : 'text-white drop-shadow-md'
              }`}
            >
              Travel<span className={isSolid ? 'text-sky-600' : 'text-sky-300'}>Mate</span>
            </span>
          </Link>

          {/* Thanh điều hướng chính dành cho màn hình máy tính */}
          <nav className="hidden md:flex items-center gap-8">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `text-base font-semibold transition-colors ${
                  isActive
                    ? 'text-primary border-b-2 border-primary py-1'
                    : isSolid
                    ? 'text-slate-700 hover:text-primary'
                    : 'text-white hover:text-slate-200 drop-shadow-md'
                }`
              }
            >
              Trang chủ
            </NavLink>
            <NavLink
              to="/explore"
              className={({ isActive }) =>
                `text-base font-semibold transition-colors ${
                  isActive
                    ? 'text-primary border-b-2 border-primary py-1'
                    : isSolid
                    ? 'text-slate-700 hover:text-primary'
                    : 'text-white hover:text-slate-200 drop-shadow-md'
                }`
              }
            >
              Khám phá
            </NavLink>

            <NavLink
              to="/wishlist"
              className={({ isActive }) =>
                `text-base font-semibold transition-colors ${
                  isActive
                    ? 'text-primary border-b-2 border-primary py-1'
                    : isSolid
                    ? 'text-slate-700 hover:text-primary'
                    : 'text-white hover:text-slate-200 drop-shadow-md'
                }`
              }
            >
              Yêu thích
            </NavLink>
            <NavLink
              to="/history"
              className={({ isActive }) =>
                `text-base font-semibold transition-colors ${
                  isActive
                    ? 'text-primary border-b-2 border-primary py-1'
                    : isSolid
                    ? 'text-slate-700 hover:text-primary'
                    : 'text-white hover:text-slate-200 drop-shadow-md'
                }`
              }
            >
              Lịch sử tìm kiếm
            </NavLink>

            {/* Liên kết trang quản trị chỉ hiển thị khi tài khoản có quyền Admin */}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `text-base font-semibold transition-colors ${
                    isActive
                      ? 'text-primary border-b-2 border-primary py-1'
                      : isSolid
                      ? 'text-slate-700 hover:text-primary'
                      : 'text-white hover:text-slate-200 drop-shadow-md'
                  }`
                }
              >
                Quản trị
              </NavLink>
            )}
          </nav>

          {/* Khu vực bên phải trên máy tính: menu hồ sơ nếu đã đăng nhập hoặc nút Đăng ký / Đăng nhập */}
          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <div className="relative" ref={dropdownRef}>
                {/* Nút kích hoạt hiển thị ảnh đại diện và tên người dùng */}
                <button
                  type="button"
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border transition-all ${
                    isSolid
                      ? 'border-slate-200 hover:border-slate-300 bg-slate-50'
                      : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {user?.avatarUrl ? (
                    <img
                      src={resolveAvatarUrl(user.avatarUrl)}
                      alt={user.hoTen}
                      className="w-8 h-8 rounded-full object-cover border border-white/40"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
                      {user?.hoTen ? user.hoTen.charAt(0) : <UserIcon size={16} />}
                    </div>
                  )}
                  <span
                    className={`text-sm font-semibold max-w-[130px] truncate ${
                      isSolid ? 'text-slate-800' : 'text-white'
                    }`}
                  >
                    {user?.hoTen || 'Thành viên'}
                  </span>
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      isUserDropdownOpen ? 'rotate-180' : ''
                    } ${isSolid ? 'text-slate-500' : 'text-white/80'}`}
                  />
                </button>

                {/* Menu thả xuống chứa thông tin tài khoản, các lối tắt chức năng và nút đăng xuất */}
                {isUserDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-fadeIn font-sans">
                    {/* Khối hiển thị tên, email và vai trò của tài khoản đang đăng nhập */}
                    <div className="px-4 py-3 border-b border-slate-100">
                      <p className="text-xs text-slate-400 font-medium">Đăng nhập với tư cách</p>
                      <p className="text-sm font-bold text-slate-800 truncate mt-0.5">{user?.hoTen}</p>
                      <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                      <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-100">
                        {user?.vaiTro === 'Admin' ? 'Quản trị viên' : 'Thành viên'}
                      </div>
                    </div>

                    {/* Nhóm nút chức năng mở modal hồ sơ, sở thích và điều hướng nhanh */}
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          setIsProfileModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-sky-50 hover:text-primary transition-colors text-left"
                      >
                        <UserIcon size={16} className="text-sky-600" />
                        <span>Hồ sơ cá nhân</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          setIsPrefModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-sky-50 hover:text-primary transition-colors text-left"
                      >
                        <Sparkles size={16} className="text-sky-600" />
                        <span>Sở thích của tôi</span>
                      </button>

                      <Link
                        to="/wishlist"
                        onClick={() => setIsUserDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-sky-50 hover:text-primary transition-colors"
                      >
                        <Heart size={16} className="text-rose-500" />
                        <span>Danh sách yêu thích</span>
                      </Link>

                      <Link
                        to="/history"
                        onClick={() => setIsUserDropdownOpen(false)}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-sky-50 hover:text-primary transition-colors"
                      >
                        <History size={16} className="text-amber-500" />
                        <span>Lịch sử nhận diện</span>
                      </Link>

                      {/* Lối tắt bảng điều khiển quản trị chỉ hiển thị cho Admin */}
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setIsUserDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-sky-50 hover:text-primary transition-colors"
                        >
                          <Shield size={16} className="text-indigo-600" />
                          <span>Bảng điều khiển Quản trị</span>
                        </Link>
                      )}
                    </div>

                    {/* Nút đăng xuất khỏi hệ thống */}
                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium"
                      >
                        <LogOut size={16} />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-5">
                <Link
                  to="/register"
                  className={`text-base font-semibold transition-colors ${
                    isSolid ? 'text-slate-700 hover:text-primary' : 'text-white hover:text-slate-200 drop-shadow-md'
                  }`}
                >
                  Đăng ký
                </Link>
                <Link
                  to="/login"
                  className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-xl font-semibold transition-colors shadow-md"
                >
                  Đăng nhập
                </Link>
              </div>
            )}
          </div>

          {/* Nút bật/tắt menu điều hướng trên màn hình di động */}
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className={`p-2 rounded-xl transition-colors ${
                isSolid ? 'text-slate-700 hover:bg-slate-100' : 'text-white hover:bg-white/10'
              }`}
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Menu điều hướng thả xuống dành cho thiết bị di động */}
        {isMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-100 px-6 py-5 space-y-4 shadow-xl font-sans">
            {/* Danh sách các liên kết trang và lối tắt hồ sơ / sở thích trên di động */}
            <nav className="flex flex-col space-y-3">
              <Link
                to="/"
                onClick={() => setIsMenuOpen(false)}
                className="text-base font-semibold text-slate-700 hover:text-primary"
              >
                Trang chủ
              </Link>
              <Link
                to="/explore"
                onClick={() => setIsMenuOpen(false)}
                className="text-base font-semibold text-slate-700 hover:text-primary"
              >
                Khám phá
              </Link>
              <Link
                to="/wishlist"
                onClick={() => setIsMenuOpen(false)}
                className="text-base font-semibold text-slate-700 hover:text-primary"
              >
                Yêu thích
              </Link>
              <Link
                to="/history"
                onClick={() => setIsMenuOpen(false)}
                className="text-base font-semibold text-slate-700 hover:text-primary"
              >
                Lịch sử tìm kiếm
              </Link>
              {isAuthenticated && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsProfileModalOpen(true);
                    }}
                    className="text-left text-base font-semibold text-sky-600 flex items-center gap-2"
                  >
                    <UserIcon size={16} />
                    <span>Hồ sơ cá nhân</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsPrefModalOpen(true);
                    }}
                    className="text-left text-base font-semibold text-sky-600 flex items-center gap-2"
                  >
                    <Sparkles size={16} />
                    <span>Sở thích của tôi</span>
                  </button>
                </>
              )}
              {/* Liên kết quản trị trên di động chỉ hiển thị cho Admin */}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setIsMenuOpen(false)}
                  className="text-base font-semibold text-indigo-600"
                >
                  Quản trị
                </Link>
              )}
            </nav>

            {/* Khu vực thông tin tài khoản và nút đăng xuất / đăng nhập trên di động */}
            <div className="pt-4 border-t border-slate-100 flex flex-col space-y-2">
              {isAuthenticated ? (
                <>
                  <div className="flex items-center gap-3 py-2">
                    {user?.avatarUrl ? (
                      <img
                        src={resolveAvatarUrl(user.avatarUrl)}
                        alt={user.hoTen}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-xs uppercase">
                        {user?.hoTen?.charAt(0) || 'U'}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-800">{user?.hoTen}</p>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full text-center py-2.5 rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold hover:bg-rose-50"
                  >
                    Đăng xuất
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full text-center py-2.5 rounded-xl bg-primary text-white text-sm font-semibold shadow-md"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setIsMenuOpen(false)}
                    className="w-full text-center py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50"
                  >
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Modal chỉnh sửa hồ sơ cá nhân và bảo mật tài khoản */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />

      {/* Modal thiết lập sở thích du lịch cá nhân */}
      <PreferencesModal
        isOpen={isPrefModalOpen}
        onClose={() => setIsPrefModalOpen(false)}
      />
    </>
  );
};

export default Navbar;
