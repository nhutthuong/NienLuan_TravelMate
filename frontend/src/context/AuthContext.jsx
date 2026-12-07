// Context quản lý trạng thái xác thực, phiên đăng nhập và thông tin hồ sơ người dùng
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

// Tạo đối tượng Context dùng chung cho toàn bộ ứng dụng
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Đọc token từ sessionStorage khi khởi tạo để giữ phiên làm việc trong cùng tab trình duyệt
  const [token, setToken] = useState(() => sessionStorage.getItem('token') || null);
  // Thông tin chi tiết của người dùng hiện tại sau khi xác thực thành công
  const [user, setUser] = useState(null);
  // Chỉ bật trạng thái đang tải ban đầu nếu đã có sẵn token cần kiểm tra lại với máy chủ
  const [loading, setLoading] = useState(() => Boolean(sessionStorage.getItem('token')));

  // Đăng xuất: xóa token, đặt lại state người dùng và tắt tự động chọn tài khoản của Google
  const logout = useCallback(() => {
    sessionStorage.removeItem('token');
    setToken(null);
    setUser(null);
    if (window.google?.accounts?.id?.disableAutoSelect) {
      window.google.accounts.id.disableAutoSelect();
    }
  }, []);

  // Tải lại hồ sơ người dùng từ API /auth/me dựa trên token đang lưu trong sessionStorage
  const loadUserProfile = useCallback(async () => {
    const savedToken = sessionStorage.getItem('token');
    if (!savedToken) {
      return;
    }

    try {
      const data = await api.auth.getMe();
      // Chuẩn hóa các trường thông tin người dùng, đảm bảo sở thích luôn là một mảng
      setUser({
        maNguoiDung: data.maNguoiDung,
        hoTen: data.hoTen,
        email: data.email,
        avatarUrl: data.avatarUrl,
        ngaySinh: data.ngaySinh,
        vaiTro: data.vaiTro,
        trangThai: data.trangThai,
        phuongThucXacThuc: data.phuongThucXacThuc,
        createdAt: data.createdAt,
        soThich: Array.isArray(data.soThich) ? data.soThich : [],
      });
    } catch (err) {
      // Nếu token hết hạn hoặc không hợp lệ thì đăng xuất để làm sạch phiên
      console.error('Khong the xac thuc phien lam viec:', err.message);
      logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  // Tự động xác thực và tải thông tin người dùng ngay khi AuthProvider được gắn vào DOM
  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  // Đăng nhập bằng email và mật khẩu, lưu token và cập nhật trạng thái người dùng
  const login = async (email, matKhau) => {
    const res = await api.auth.login(email, matKhau);
    const { token: receivedToken, user: receivedUser } = res;
    sessionStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(receivedUser);
    return res;
  };

  // Đăng ký tài khoản mới kèm danh sách sở thích loại hình du lịch ban đầu
  const register = async ({ hoTen, email, matKhau, maLoaiHinhList = [] }) => {
    const res = await api.auth.register({ hoTen, email, matKhau, maLoaiHinhList });
    const { token: receivedToken, user: receivedUser } = res;
    sessionStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(receivedUser);
    return res;
  };

  // Đăng nhập bằng mã xác thực (credential/access token) trả về từ Google OAuth
  const loginWithGoogle = async (credential) => {
    const res = await api.auth.google(credential);
    const { token: receivedToken, user: receivedUser } = res;
    sessionStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(receivedUser);
    return res;
  };

  // Cập nhật danh sách sở thích du lịch lên máy chủ và đồng bộ ngay vào state hiện tại
  const updatePreferences = async (maLoaiHinhList) => {
    const res = await api.auth.updatePreferences(maLoaiHinhList);
    const newPreferences = res.soThich || maLoaiHinhList;
    setUser((prev) => (prev ? { ...prev, soThich: newPreferences } : null));
    return newPreferences;
  };

  // Cập nhật thông tin hồ sơ cá nhân và gộp dữ liệu mới trả về vào đối tượng user
  const updateProfile = useCallback(async (profileData) => {
    const res = await api.auth.updateProfile(profileData);
    if (res?.user) {
      setUser((prev) => (prev ? { ...prev, ...res.user } : res.user));
    }
    return res;
  }, []);

  // Cờ dẫn xuất xác định người dùng đã đăng nhập hợp lệ và có quyền Quản trị viên hay không
  const isAuthenticated = Boolean(token && user);
  const isAdmin = user?.vaiTro === 'Admin';

  // Đóng gói toàn bộ dữ liệu và hàm thao tác để chia sẻ qua AuthContext
  const value = {
    token,
    user,
    loading,
    isAuthenticated,
    isAdmin,
    login,
    register,
    loginWithGoogle,
    logout,
    updatePreferences,
    updateProfile,
    reloadProfile: loadUserProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook giúp các component con truy cập nhanh trạng thái và hàm xác thực
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phai duoc su dung ben trong AuthProvider');
  }
  return context;
};

export default AuthContext;
