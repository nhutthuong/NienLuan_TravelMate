// Component ranh giới lỗi (Error Boundary) chặn các lỗi JavaScript trong cây component con và hiển thị giao diện dự phòng
import React from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';

// React hiện chỉ hỗ trợ Error Boundary thông qua class component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    // Lưu trạng thái có lỗi hay không và đối tượng lỗi bắt được
    this.state = { hasError: false, error: null };
  }

  // Phương thức vòng đời tĩnh được React gọi ngay khi một component con ném lỗi lúc render
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  // Ghi nhận chi tiết lỗi và stack component ra console để phục vụ gỡ lỗi
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary bat duoc loi:', error, errorInfo);
  }

  render() {
    // Nếu xảy ra lỗi, hiển thị màn hình thông báo thân thiện cùng nút tải lại và về trang chủ
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center">
            {/* Biểu tượng cảnh báo sự cố */}
            <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-rose-100">
              <AlertCircle size={32} />
            </div>
            <h2 className="text-2xl font-bold font-heading text-slate-800 mb-2">Đã xảy ra sự cố hiển thị</h2>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">
              Trang web gặp lỗi không mong muốn khi tải dữ liệu. Vui lòng thử tải lại trang hoặc quay về trang chủ.
            </p>
            {/* Hiển thị thông điệp lỗi kỹ thuật nếu có để tiện kiểm tra */}
            {this.state.error?.message && (
              <div className="mb-6 p-3 bg-rose-50 rounded-xl text-rose-700 text-xs font-mono text-left overflow-x-auto">
                {this.state.error.message}
              </div>
            )}
            {/* Nhóm nút thao tác khôi phục cho người dùng */}
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-primary text-xs py-2.5 px-5 flex items-center gap-1.5"
              >
                <RefreshCw size={14} />
                <span>Tải lại trang</span>
              </button>
              <a
                href="/"
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold text-xs flex items-center gap-1.5 transition-colors"
              >
                <Home size={14} />
                <span>Trang chủ</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    // Khi không có lỗi, hiển thị bình thường các component con bên trong
    return this.props.children;
  }
}

export default ErrorBoundary;

