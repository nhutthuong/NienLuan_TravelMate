import React, { useState, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import GoogleSignInButton from '../components/GoogleSignInButton';

// Trang Đăng nhập: cho phép người dùng xác thực bằng Email/Mật khẩu hoặc Google OAuth2,
// đồng thời hỗ trợ ghi nhớ email và tự động điều hướng theo vai trò tài khoản.
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  // State bật/tắt hiển thị mật khẩu và lưu dữ liệu form (tự điền email đã ghi nhớ từ localStorage nếu có)
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: localStorage.getItem('remember_email') || '',
    password: '',
    rememberMe: Boolean(localStorage.getItem('remember_email')),
  });
  // State quản lý trạng thái đang gửi yêu cầu, thông báo lỗi/thông tin chung và lỗi từng trường
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg] = useState(location.state?.message || '');
  const [errors, setErrors] = useState({});

  // Đường dẫn trang trước đó để quay lại sau khi đăng nhập thành công (mặc định là Trang chủ)
  const from = location.state?.from?.pathname || '/';

  // Kiểm tra dữ liệu đầu vào trước khi gửi yêu cầu đăng nhập
  const validate = () => {
    const newErrors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Kiểm tra email không được để trống và phải đúng định dạng cơ bản
    if (!formData.email.trim()) {
      newErrors.email = 'Vui lòng nhập địa chỉ email';
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = 'Định dạng email không hợp lệ (ví dụ: nguyenvana@gmail.com)';
    }

    // Kiểm tra mật khẩu không rỗng và đạt độ dài tối thiểu 6 ký tự
    if (!formData.password) {
      newErrors.password = 'Vui lòng nhập mật khẩu';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Mật khẩu phải có tối thiểu 6 ký tự';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Xử lý gửi biểu mẫu đăng nhập bằng Email và Mật khẩu
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validate()) {
      return;
    }

    setIsLoading(true);

    try {
      const res = await login(formData.email.trim(), formData.password);

      // Lưu hoặc xóa email trong localStorage tùy theo lựa chọn "Ghi nhớ đăng nhập"
      if (formData.rememberMe) {
        localStorage.setItem('remember_email', formData.email.trim());
      } else {
        localStorage.removeItem('remember_email');
      }

      // Tài khoản Quản trị viên đi thẳng vào trang quản trị, người dùng thường quay về trang trước đó
      const isAdminAccount = res?.user?.vaiTro === 'Admin';
      navigate(isAdminAccount ? '/admin' : from, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Email hoặc mật khẩu không chính xác');
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý khi đăng nhập bằng Google OAuth2 thành công
  const handleGoogleSuccess = useCallback((res) => {
    if (res.accountLinked) {
      alert('Tài khoản đã được liên kết với Google. Từ nay vui lòng đăng nhập bằng Google.');
    }
    const isAdminAccount = res?.user?.vaiTro === 'Admin';
    navigate(isAdminAccount ? '/admin' : from, { replace: true });
  }, [navigate, from]);

  // Hiển thị thông báo lỗi nếu quá trình xác thực Google thất bại
  const handleGoogleError = useCallback((err) => {
    setErrorMsg(err.message || 'Xác thực Google thất bại');
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 sm:px-6 pt-20 pb-4 font-sans">
      <div className="max-w-4xl lg:max-w-5xl w-full bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden grid grid-cols-1 lg:grid-cols-12 my-auto">
        {/* Cột bên trái: Khu vực nhận diện thương hiệu và giới thiệu lợi ích tài khoản */}
        <div className="lg:col-span-5 bg-gradient-to-br from-sky-700 via-sky-600 to-cyan-600 p-6 sm:p-8 lg:p-10 text-white flex flex-col justify-between relative overflow-hidden">
          {/* Hiệu ứng đốm sáng mờ trang trí ở hai góc nền */}
          <div className="absolute -top-20 -left-20 w-60 h-60 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-cyan-400/20 rounded-full blur-xl pointer-events-none" />

          {/* Logo thương hiệu và lời chào mừng */}
          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white hover:text-sky-100 transition-colors group">
              <img src="/traveler_filled_white.png" alt="TravelMate" className="w-8 h-8 sm:w-9 sm:h-9 object-contain drop-shadow-sm transition-transform duration-300 group-hover:scale-105" />
              <span className="text-xl sm:text-2xl font-extrabold font-heading tracking-wide">TravelMate</span>
            </Link>
            <div className="mt-5 sm:mt-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold text-sky-100 mb-3 border border-white/20">
                <Sparkles size={13} className="text-amber-300" />
                <span>Nhận diện du lịch bằng AI</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold font-heading leading-snug">
                Chào mừng bạn quay trở lại!
              </h2>
              <p className="mt-2 text-sky-100/90 text-xs sm:text-sm leading-relaxed">
                Đăng nhập để xem lịch sử quét nhận diện ảnh phong cảnh qua mạng nơ-ron ResNet50 và tiếp tục khám phá các điểm đến thú vị.
              </p>
            </div>
          </div>

          {/* Danh sách các tiện ích nổi bật dành cho thành viên */}
          <div className="relative z-10 space-y-2.5 my-5 sm:my-6">
            <div className="flex items-center gap-3 text-xs sm:text-sm text-sky-50">
              <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 size={13} className="text-emerald-300" />
              </div>
              <span>Lưu danh mục yêu thích &amp; lịch sử quét</span>
            </div>
            <div className="flex items-center gap-3 text-xs sm:text-sm text-sky-50">
              <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 size={13} className="text-emerald-300" />
              </div>
              <span>Gợi ý khách sạn &amp; điểm check-in chuẩn xác</span>
            </div>
            <div className="flex items-center gap-3 text-xs sm:text-sm text-sky-50">
              <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 size={13} className="text-emerald-300" />
              </div>
              <span>Bảo mật phiên đăng nhập an toàn bằng JWT</span>
            </div>
          </div>

          {/* Thông tin tiêu chuẩn bảo mật ở chân cột trái */}
          <div className="relative z-10 pt-3 border-t border-white/15 flex items-center gap-2 text-xs text-sky-100/80">
            <ShieldCheck size={15} className="text-sky-200" />
            <span>Xác thực chuẩn Token JWT &amp; Google OAuth2</span>
          </div>
        </div>

        {/* Cột bên phải: Khu vực biểu mẫu đăng nhập */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            {/* Tiêu đề biểu mẫu */}
            <div className="mb-4 sm:mb-5">
              <h1 className="text-xl sm:text-2xl font-bold font-heading text-slate-800">
                Đăng nhập tài khoản
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Nhập thông tin xác thực để truy cập các tiện ích cá nhân
              </p>
            </div>

            {/* Khung hiển thị thông báo lỗi hoặc thông báo chuyển hướng */}
            {errorMsg && (
              <div className="mb-3.5 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs sm:text-sm">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            {infoMsg && (
              <div className="mb-3.5 p-3 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-2 text-sky-800 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-sky-600" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* Nút đăng nhập nhanh bằng tài khoản Google */}
            <div className="mb-3.5">
              <GoogleSignInButton
                text="signin_with"
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
              />
            </div>

            {/* Đường ngăn cách giữa đăng nhập Google và đăng nhập Email */}
            <div className="relative flex items-center justify-center my-3.5">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider whitespace-nowrap shrink-0">
                hoặc đăng nhập bằng Email
              </span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            {/* Biểu mẫu đăng nhập bằng Email và Mật khẩu (tắt kiểm tra mặc định của trình duyệt để dùng validate tùy chỉnh) */}
            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              {/* Trường nhập địa chỉ Email */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Địa chỉ Email
                </label>
                <div className="relative">
                  <Mail
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.email ? 'text-rose-500' : 'text-slate-400'
                    }`}
                    size={17}
                  />
                  <input
                    type="email"
                    placeholder="nguyenvana@gmail.com"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    className={`w-full pl-10 pr-4 py-2 rounded-xl border text-sm outline-none transition-all ${
                      errors.email
                        ? 'border-rose-400 bg-rose-50/20 text-slate-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-slate-200 bg-slate-50 focus:bg-white text-slate-800 focus:ring-2 focus:ring-primary focus:border-transparent'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1 font-medium animate-fadeIn">
                    <AlertCircle size={12} className="shrink-0" />
                    <span>{errors.email}</span>
                  </p>
                )}
              </div>

              {/* Trường nhập mật khẩu kèm nút ẩn/hiện */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Mật khẩu
                  </label>
                </div>
                <div className="relative">
                  <Lock
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                      errors.password ? 'text-rose-500' : 'text-slate-400'
                    }`}
                    size={17}
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => {
                      setFormData({ ...formData, password: e.target.value });
                      if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                    }}
                    className={`w-full pl-10 pr-11 py-2 rounded-xl border text-sm outline-none transition-all ${
                      errors.password
                        ? 'border-rose-400 bg-rose-50/20 text-slate-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'border-slate-200 bg-slate-50 focus:bg-white text-slate-800 focus:ring-2 focus:ring-primary focus:border-transparent'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1 font-medium animate-fadeIn">
                    <AlertCircle size={12} className="shrink-0" />
                    <span>{errors.password}</span>
                  </p>
                )}
              </div>

              {/* Tùy chọn ghi nhớ địa chỉ email cho lần đăng nhập tiếp theo */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.rememberMe}
                    onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                    className="w-3.5 h-3.5 text-primary rounded border-slate-300 focus:ring-primary"
                  />
                  <span className="text-xs text-slate-600 font-medium">Ghi nhớ đăng nhập</span>
                </label>
              </div>

              {/* Nút gửi biểu mẫu đăng nhập */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full btn-primary py-2.5 flex items-center justify-center gap-2 mt-1 shadow-md hover:shadow-lg disabled:opacity-70 transition-all font-semibold text-sm"
              >
                {isLoading ? (
                  <span>Đang xác thực...</span>
                ) : (
                  <>
                    <span>Đăng nhập</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            {/* Liên kết chuyển sang trang đăng ký cho người dùng mới */}
            <p className="mt-4 sm:mt-5 text-center text-xs sm:text-sm text-slate-600">
              Chưa có tài khoản?{' '}
              <Link to="/register" className="text-primary font-bold hover:underline">
                Đăng ký ngay
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
