// Điểm khởi chạy chính (entry point) của ứng dụng React phía client
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Tệp CSS toàn cục chứa cấu hình Tailwind và các lớp tiện ích chung
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'

// Gắn cây component gốc vào phần tử #root trong index.html
createRoot(document.getElementById('root')).render(
  // StrictMode giúp phát hiện sớm các lỗi tiềm ẩn và vòng đời không an toàn ở chế độ phát triển
  <StrictMode>
    {/* BrowserRouter quản lý điều hướng URL phía trình duyệt theo chuẩn SPA */}
    <BrowserRouter>
      {/* ErrorBoundary bắt các lỗi runtime trong quá trình render để tránh trắng trang */}
      <ErrorBoundary>
        {/* AuthProvider cung cấp trạng thái đăng nhập và thông tin người dùng cho toàn ứng dụng */}
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
