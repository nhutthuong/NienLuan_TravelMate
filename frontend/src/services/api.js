// Tầng dịch vụ gọi API tập trung sử dụng Fetch API, tự động gắn JWT và chuẩn hóa lỗi trả về
// Địa chỉ gốc của máy chủ backend, ưu tiên lấy từ biến môi trường Vite
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Lấy JWT token hiện tại được lưu trong sessionStorage
const getAuthToken = () => {
  return sessionStorage.getItem('token');
};

// Lưu hoặc xóa JWT token trong sessionStorage
const setAuthToken = (token) => {
  if (token) {
    sessionStorage.setItem('token', token);
  } else {
    sessionStorage.removeItem('token');
  }
};

// Hàm gửi yêu cầu HTTP lõi xử lý query params, header xác thực, định dạng body và bóc tách phản hồi
const request = async (endpoint, options = {}) => {
  // Ghép BASE_URL và endpoint, đảm bảo luôn có đúng một dấu '/' ngăn cách
  const url = new URL(`${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`);

  // Gắn các tham số truy vấn (query string), bỏ qua giá trị rỗng hoặc không xác định
  if (options.params) {
    Object.entries(options.params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.append(key, val);
      }
    });
  }

  // Tự động chèn Bearer token vào header Authorization nếu người dùng đã đăng nhập
  const headers = { ...options.headers };
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Chỉ mặc định Content-Type là JSON khi dữ liệu gửi đi không phải FormData (tải tệp)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  // Chuyển đối tượng JavaScript thuần thành chuỗi JSON trước khi gửi đi
  let body = options.body;
  if (!isFormData && body && typeof body === 'object') {
    body = JSON.stringify(body);
  }

  const config = {
    ...options,
    headers,
    body,
  };

  // Loại bỏ thuộc tính params tùy biến vì fetch chuẩn không sử dụng trường này
  delete config.params;

  const response = await fetch(url.toString(), config);

  // Phản hồi 204 No Content không có nội dung trả về
  if (response.status === 204) {
    return null;
  }

  // Phân tích nội dung phản hồi theo kiểu dữ liệu JSON hoặc văn bản thuần
  let data = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  // Nếu mã trạng thái HTTP không nằm trong nhóm thành công (2xx) thì ném đối tượng Error kèm status và payload
  if (!response.ok) {
    const errorMsg =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      `Yeu cau that bai voi ma loi ${response.status}`;
    const err = new Error(errorMsg);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
};

// Các hàm tiện ích bọc sẵn phương thức HTTP cơ bản
const get = (endpoint, params = {}, options = {}) => {
  return request(endpoint, { ...options, method: 'GET', params });
};

const post = (endpoint, body = {}, options = {}) => {
  return request(endpoint, { ...options, method: 'POST', body });
};

const put = (endpoint, body = {}, options = {}) => {
  return request(endpoint, { ...options, method: 'PUT', body });
};

const patch = (endpoint, body = {}, options = {}) => {
  return request(endpoint, { ...options, method: 'PATCH', body });
};

const del = (endpoint, options = {}) => {
  return request(endpoint, { ...options, method: 'DELETE' });
};

// Đối tượng API gom nhóm toàn bộ endpoint theo từng phân hệ chức năng
export const api = {
  get,
  post,
  put,
  patch,
  delete: del,
  request,
  getAuthToken,
  setAuthToken,

  // Nhóm API xác thực, tài khoản và hồ sơ cá nhân
  auth: {
    login: (email, matKhau) => post('/auth/login', { email, matKhau }),
    register: (payload) => post('/auth/register', payload),
    google: (credentialOrToken) => post('/auth/google', { credential: credentialOrToken, token: credentialOrToken }),
    getMe: () => get('/auth/me'),
    updatePreferences: (maLoaiHinhList) => put('/auth/preferences', { maLoaiHinhList }),
    updateProfile: (payload) => put('/auth/profile', payload),
    changePassword: (payload) => put('/auth/password', payload),
    // Tải lên ảnh đại diện mới dưới dạng multipart/form-data
    uploadAvatar: (file) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return post('/auth/avatar', formData);
    },
  },

  // Nhóm API địa danh, thời tiết và danh mục dùng chung (loại hình, tiện nghi, hoạt động)
  locations: {
    getAll: (params) => get('/locations', params),
    getById: (id) => get(`/locations/${id}`),
    getWeather: (id) => get(`/locations/${id}/weather`),
    getCategories: () => get('/categories'),
    getAmenities: () => get('/amenities'),
    getActivities: () => get('/activities'),
  },

  // Nhóm API địa điểm tham quan và đánh giá của người dùng
  attractions: {
    getAll: (params) => get('/attractions', params),
    getById: (id) => get(`/attractions/${id}`),
    getNearby: (id, params) => get(`/attractions/${id}/nearby`, params),
    addReview: (id, payload) => post(`/attractions/${id}/reviews`, payload),
    updateReview: (id, reviewId, payload) =>
      put(reviewId ? `/attractions/${id}/reviews/${reviewId}` : `/attractions/${id}/reviews`, payload),
    deleteReview: (id, reviewId) =>
      del(reviewId ? `/attractions/${id}/reviews/${reviewId}` : `/attractions/${id}/reviews`),
  },

  // Nhóm API khách sạn và đánh giá của người dùng
  hotels: {
    getAll: (params) => get('/hotels', params),
    getById: (id) => get(`/hotels/${id}`),
    getNearby: (id, params) => get(`/hotels/${id}/nearby`, params),
    addReview: (id, payload) => post(`/hotels/${id}/reviews`, payload),
    updateReview: (id, reviewId, payload) =>
      put(reviewId ? `/hotels/${id}/reviews/${reviewId}` : `/hotels/${id}/reviews`, payload),
    deleteReview: (id, reviewId) =>
      del(reviewId ? `/hotels/${id}/reviews/${reviewId}` : `/hotels/${id}/reviews`),
  },

  // Nhóm API nhận diện địa danh du lịch từ hình ảnh bằng mô hình AI
  ai: {
    predict: (file) => {
      const formData = new FormData();
      formData.append('image', file);
      return post('/ai/predict', formData);
    },
  },

  // Nhóm API danh sách yêu thích và lịch sử nhận diện AI của người dùng
  wishlist: {
    get: () => get('/wishlist'),
    toggle: (payload) => post('/wishlist/toggle', payload),
    remove: (payload) => post('/wishlist/remove', payload),
  },
  history: {
    get: (params) => get('/history', params),
    getAll: (params) => get('/history', params),
    delete: (id) => del(`/history/${id}`),
    clear: () => del('/history'),
    updateNote: (id, ghiChu) => patch(`/history/${id}/note`, { ghiChu }),
  },

  // Nhóm API quản trị hệ thống dành riêng cho vai trò Admin
  admin: {
    getStats: () => get('/admin/stats'),
    getUsers: (params) => get('/admin/users', params),
    updateUserStatus: (id, trangThai) => patch(`/admin/users/${id}/status`, { trangThai }),
    createLocation: (data) => post('/admin/locations', data),
    updateLocation: (id, data) => put(`/admin/locations/${id}`, data),
    deleteLocation: (id) => del(`/admin/locations/${id}`),
    createAttraction: (data) => post('/admin/attractions', data),
    updateAttraction: (id, data) => put(`/admin/attractions/${id}`, data),
    deleteAttraction: (id) => del(`/admin/attractions/${id}`),
    createHotel: (data) => post('/admin/hotels', data),
    updateHotel: (id, data) => put(`/admin/hotels/${id}`, data),
    deleteHotel: (id) => del(`/admin/hotels/${id}`),
    getReviews: (params) => get('/admin/reviews', params),
    updateReviewStatus: (type, id, status) => patch(`/admin/reviews/${type}/${id}/status`, { status }),
    deleteReview: (type, id) => del(`/admin/reviews/${type}/${id}`),
    createAmenity: (data) => post('/admin/amenities', data),
    updateAmenity: (id, data) => put(`/admin/amenities/${id}`, data),
    deleteAmenity: (id) => del(`/admin/amenities/${id}`),
    createActivity: (data) => post('/admin/activities', data),
    updateActivity: (id, data) => put(`/admin/activities/${id}`, data),
    deleteActivity: (id) => del(`/admin/activities/${id}`),
    // Tải ảnh chung cho địa điểm tham quan và khách sạn
    uploadImage: (file) => {
      const formData = new FormData();
      formData.append('image', file);
      return post('/admin/upload', formData);
    },
    // Tải ảnh riêng cho địa danh du lịch
    uploadLocationImage: (file) => {
      const formData = new FormData();
      formData.append('image', file);
      return post('/admin/locations/upload-image', formData);
    },
    // Dọn dẹp các tệp ảnh địa danh không còn được tham chiếu trên máy chủ
    cleanupLocationImages: () => post('/admin/locations/cleanup-images'),
  },
};

export default api;

