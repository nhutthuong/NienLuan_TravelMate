// Modal thêm mới và chỉnh sửa thông tin Địa danh trong trang quản trị
import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  Save,
  Sparkles,
  MapPin,
  Compass,
  Image as ImageIcon,
  Info,
  AlertTriangle,
  AlertCircle,
  UploadCloud,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';

// Danh sách loại hình du lịch mặc định (dùng dự phòng khi API chưa trả về dữ liệu)
const ALL_CATEGORY_OPTIONS = [
  { maLoaiHinh: 'LH0001', ten: 'Thiên nhiên' },
  { maLoaiHinh: 'LH0002', ten: 'Văn hóa' },
  { maLoaiHinh: 'LH0003', ten: 'Lịch sử' },
  { maLoaiHinh: 'LH0004', ten: 'Nghỉ dưỡng' },
  { maLoaiHinh: 'LH0005', ten: 'Khám phá' },
  { maLoaiHinh: 'LH0006', ten: 'Mạo hiểm' },
  { maLoaiHinh: 'LH0007', ten: 'Biển đảo' },
  { maLoaiHinh: 'LH0008', ten: 'Ẩm thực' },
  { maLoaiHinh: 'LH0009', ten: 'Tâm linh' },
  { maLoaiHinh: 'LH0010', ten: 'Di sản' },
  { maLoaiHinh: 'LH0011', ten: 'Sinh thái' },
];

/**
 * Component hộp thoại quản lý Địa danh (thêm mới hoặc cập nhật).
 * Nhận trạng thái biểu mẫu từ component cha để đồng bộ dữ liệu khi lưu.
 */
const DestinationModal = ({
  isOpen,
  onClose,
  editingDestination,
  destForm,
  setDestForm,
  onSave,
  availableCategories = ALL_CATEGORY_OPTIONS,
  isSaving = false,
}) => {
  // Không hiển thị modal khi trạng thái mở đang tắt
  if (!isOpen) return null;

  // Kiểm tra xem địa danh đang chỉnh sửa có nằm trong nhóm 10 địa danh mẫu tích hợp AI hay không
  const isAiLocation = Boolean(
    editingDestination &&
    (
      (typeof editingDestination.id === 'string' &&
        editingDestination.id.startsWith('DD00') &&
        parseInt(editingDestination.id.replace('DD', ''), 10) <= 10) ||
      (typeof editingDestination.id === 'number' && editingDestination.id <= 10)
    )
  );

  // Ưu tiên danh mục loại hình từ API, nếu rỗng thì dùng danh sách mặc định
  const categoriesList = availableCategories.length > 0 ? availableCategories : ALL_CATEGORY_OPTIONS;

  // Tham chiếu tới thẻ input chọn tệp ảnh bị ẩn
  const fileInputRef = useRef(null);
  // Bật/tắt ô nhập đường dẫn URL ảnh thủ công
  const [showManualUrl, setShowManualUrl] = useState(false);
  // Lưu thông báo lỗi khi tải tệp ảnh không hợp lệ
  const [imageError, setImageError] = useState(null);
  // Các trạng thái lỗi kiểm tra dữ liệu đầu vào của biểu mẫu
  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [provinceError, setProvinceError] = useState('');

  // Đặt lại toàn bộ thông báo lỗi mỗi khi mở modal hoặc chuyển sang địa danh khác
  useEffect(() => {
    if (isOpen) {
      setFormError('');
      setNameError('');
      setProvinceError('');
      setImageError(null);
    }
  }, [isOpen, editingDestination]);

  // Kiểm tra các trường bắt buộc trước khi gọi hàm lưu từ component cha
  const handleSubmit = (e) => {
    e.preventDefault();
    let hasError = false;
    if (!destForm.name || !destForm.name.trim()) {
      setNameError('Vui lòng điền vào trường này');
      hasError = true;
    }
    if (!destForm.province || !destForm.province.trim()) {
      setProvinceError('Vui lòng điền vào trường này');
      hasError = true;
    }
    if (hasError) {
      setFormError('Vui lòng điền đầy đủ Tên địa danh và Tỉnh/Thành phố.');
      return;
    }
    // Xóa lỗi cũ và tiến hành lưu dữ liệu
    setNameError('');
    setProvinceError('');
    setFormError('');
    onSave(e);
  };

  // Xử lý khi người dùng chọn tệp ảnh đại diện từ máy tính
  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Kiểm tra định dạng tệp cho phép
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setImageError('Định dạng tệp không hợp lệ. Vui lòng chọn ảnh định dạng JPG, PNG hoặc WEBP.');
      return;
    }

    // Kiểm tra dung lượng tối đa 10MB
    if (file.size > 10 * 1024 * 1024) {
      setImageError('Dung lượng tệp vượt quá 10MB. Vui lòng chọn ảnh nhỏ hơn.');
      return;
    }

    // Tạo URL tạm thời để xem trước ảnh ngay trên giao diện
    setImageError(null);
    const previewUrl = URL.createObjectURL(file);
    setDestForm({
      ...destForm,
      imageFile: file,
      imagePreview: previewUrl,
    });
  };

  // Hủy tệp ảnh mới chọn và khôi phục lại ảnh đại diện ban đầu
  const handleResetImage = () => {
    setImageError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setDestForm({
      ...destForm,
      imageFile: null,
      imagePreview: null,
    });
  };

  // Bật/tắt một loại hình du lịch và đồng bộ đồng thời danh sách mã, tên và loại hình chính
  const handleToggleCategory = (cat) => {
    const currentIds = Array.isArray(destForm.maLoaiHinhList) ? [...destForm.maLoaiHinhList] : [];
    const currentNames = Array.isArray(destForm.categories) ? [...destForm.categories] : [];

    const idIndex = currentIds.indexOf(cat.maLoaiHinh);
    const nameIndex = currentNames.indexOf(cat.ten);

    if (idIndex > -1) {
      // Nếu đã chọn thì gỡ khỏi danh sách
      currentIds.splice(idIndex, 1);
      if (nameIndex > -1) currentNames.splice(nameIndex, 1);
    } else {
      // Nếu chưa chọn thì thêm vào danh sách
      currentIds.push(cat.maLoaiHinh);
      if (nameIndex === -1) currentNames.push(cat.ten);
    }

    setDestForm({
      ...destForm,
      maLoaiHinhList: currentIds,
      categories: currentNames,
      category: currentNames[0] || 'Thiên nhiên',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 text-slate-800 animate-scaleUp overflow-hidden">
        {/* Phần tiêu đề modal và nút đóng */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50/60 shrink-0">
          <h3 className="text-xl font-bold font-heading text-slate-900 flex items-center gap-2">
            <Compass className="text-sky-600" size={22} />
            <span>{editingDestination ? 'Chỉnh sửa Địa danh' : 'Thêm Địa danh mới'}</span>
            {editingDestination && (
              <span className="text-xs font-mono font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md">
                #{editingDestination.id}
              </span>
            )}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nội dung biểu mẫu có thanh cuộn dọc, tắt validate mặc định của trình duyệt để dùng thông báo tùy chỉnh */}
        <form noValidate onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Biểu ngữ hiển thị cảnh báo lỗi khi biểu mẫu thiếu thông tin bắt buộc */}
          {formError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-xs text-rose-800 animate-fadeIn">
              <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold text-rose-900">Thông tin chưa đầy đủ</p>
                <p className="mt-0.5 text-rose-700">{formError}</p>
              </div>
              <button
                type="button"
                onClick={() => setFormError('')}
                className="text-rose-400 hover:text-rose-700 p-0.5"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Nhóm 1: Tên địa danh và Tỉnh/Thành phố trực thuộc */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Tên địa danh <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="VD: Cần Thơ, Đà Lạt, Vịnh Hạ Long..."
                  value={destForm.name || ''}
                  onChange={(e) => {
                    setDestForm({ ...destForm, name: e.target.value });
                    if (nameError) setNameError('');
                    if (formError) setFormError('');
                  }}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all placeholder:text-slate-400 ${
                    nameError
                      ? 'border-rose-400 bg-rose-50/30 text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-400/40 focus:border-rose-500'
                      : 'border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500'
                  }`}
                />
                {nameError && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-600 animate-fadeIn">
                    <AlertCircle size={14} className="shrink-0 text-rose-500" />
                    <span>{nameError}</span>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Tỉnh / Thành phố <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="VD: Cần Thơ, Lâm Đồng, Quảng Ninh..."
                  value={destForm.province || ''}
                  onChange={(e) => {
                    setDestForm({ ...destForm, province: e.target.value });
                    if (provinceError) setProvinceError('');
                    if (formError) setFormError('');
                  }}
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm transition-all placeholder:text-slate-400 ${
                    provinceError
                      ? 'border-rose-400 bg-rose-50/30 text-rose-900 focus:outline-none focus:ring-2 focus:ring-rose-400/40 focus:border-rose-500'
                      : 'border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500'
                  }`}
                />
                {provinceError && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-600 animate-fadeIn">
                    <AlertCircle size={14} className="shrink-0 text-rose-500" />
                    <span>{provinceError}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Nhóm 2: Danh hiệu nổi bật và Thời điểm du lịch lý tưởng */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Danh hiệu / Đặc trưng nổi bật
              </label>
              <input
                type="text"
                placeholder="VD: Đô thị sông nước Tây Đô, Kỳ quan Thiên nhiên..."
                value={destForm.danhHieu || ''}
                onChange={(e) => setDestForm({ ...destForm, danhHieu: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Thời điểm lý tưởng
              </label>
              <input
                type="text"
                placeholder="VD: Tháng 11 – Tháng 4, Quanh năm..."
                value={destForm.thoiDiemLyTuong || ''}
                onChange={(e) => setDestForm({ ...destForm, thoiDiemLyTuong: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Nhóm 3: Quy mô địa danh và tọa độ GPS (Vĩ độ, Kinh độ) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Quy mô
              </label>
              <input
                type="text"
                placeholder="VD: 1.439 km² - Đô thị loại I"
                value={destForm.quyMo || ''}
                onChange={(e) => setDestForm({ ...destForm, quyMo: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Vĩ độ
              </label>
              <input
                type="number"
                step="any"
                placeholder="VD: 10.045162"
                value={destForm.viDo ?? ''}
                onChange={(e) => setDestForm({ ...destForm, viDo: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Kinh độ
              </label>
              <input
                type="number"
                step="any"
                placeholder="VD: 105.746857"
                value={destForm.kinhDo ?? ''}
                onChange={(e) => setDestForm({ ...destForm, kinhDo: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Nhóm 4: Hình ảnh đại diện (tải tệp từ máy tính, xem trước hoặc nhập URL thủ công) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Hình ảnh đại diện địa danh <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowManualUrl(!showManualUrl)}
                className="text-[11px] text-sky-600 hover:text-sky-700 font-medium underline cursor-pointer"
              >
                {showManualUrl ? 'Ẩn nhập URL thủ công' : 'Hoặc nhập URL ảnh thủ công'}
              </button>
            </div>

            {/* Ô chọn tệp ảnh ẩn, được kích hoạt thông qua nút tải ảnh bên dưới */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/jpg,image/webp"
              className="hidden"
              onChange={handleImageFileChange}
            />

            {/* Khung xem trước ảnh đại diện và các nút thao tác tải tệp */}
            <div className="border border-slate-200/90 rounded-2xl p-4 bg-slate-50/70 hover:bg-slate-50 transition-all">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                {/* Khung hiển thị ảnh xem trước (tự động dùng ảnh dự phòng nếu tải lỗi) */}
                <div className="relative w-full sm:w-44 h-32 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 shadow-sm flex items-center justify-center">
                  <img
                    src={destForm.imagePreview || destForm.image || '/images/vinh_ha_long.jpg'}
                    alt="Preview"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/vinh_ha_long.jpg';
                    }}
                    className="w-full h-full object-cover"
                  />
                  {destForm.imageFile && (
                    <span className="absolute top-2 left-2 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow flex items-center gap-1">
                      <CheckCircle2 size={10} /> Mới chọn
                    </span>
                  )}
                </div>

                {/* Thông tin tệp ảnh hiện tại và các nút chọn ảnh mới / khôi phục */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    {destForm.imageFile ? (
                      <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5 truncate">
                        <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                        <span className="truncate">Tệp mới: {destForm.imageFile.name} ({(destForm.imageFile.size / 1024).toFixed(1)} KB)</span>
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 truncate">
                        <ImageIcon size={15} className="shrink-0 text-slate-400" />
                        <span className="truncate font-mono text-[11px] text-slate-600">
                          {destForm.image || 'Chưa có ảnh'}
                        </span>
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      Nhấn nút bên dưới để chọn ảnh từ máy tính (JPG, PNG, WEBP, tối đa 10MB). Khi cập nhật ảnh mới, file ảnh cũ không còn liên kết với địa danh nào sẽ tự động xóa khỏi thư mục để tiết kiệm dung lượng.
                    </p>
                    {imageError && (
                      <p className="text-xs text-rose-600 font-semibold mt-1.5 flex items-center gap-1">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{imageError}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      <UploadCloud size={15} />
                      <span>{destForm.imageFile ? 'Thay đổi ảnh khác' : 'Tải ảnh từ máy tính'}</span>
                    </button>

                    {destForm.imageFile && (
                      <button
                        type="button"
                        onClick={handleResetImage}
                        className="px-3 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        <span>Khôi phục ảnh ban đầu</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Ô nhập URL ảnh thủ công khi người dùng bật tùy chọn */}
              {showManualUrl && (
                <div className="mt-3 pt-3 border-t border-slate-200/80">
                  <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Đường dẫn URL ảnh trực tiếp
                  </label>
                  <div className="relative">
                    <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <input
                      type="text"
                      placeholder="VD: /images/cho_noi.jpg hoặc URL ảnh trực tiếp"
                      value={destForm.image || ''}
                      onChange={(e) => setDestForm({ ...destForm, image: e.target.value, imageFile: null, imagePreview: null })}
                      className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Nhóm 5: Phân loại loại hình du lịch gắn với địa danh (DiaDiem_LoaiHinh) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Phân loại Loại hình Du lịch
              </label>
              <span className="text-xs text-slate-500">
                Đã chọn: <strong className="text-sky-600 font-semibold">{destForm.maLoaiHinhList?.length || 0}</strong> loại hình
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-2.5">
              Chọn các loại hình để phục vụ tính năng lọc địa danh và thuật toán gợi ý điểm đến tương tự:
            </p>
            <div className="flex flex-wrap gap-2 p-3 bg-slate-50/80 rounded-2xl border border-slate-200">
              {categoriesList.map((cat) => {
                const isSelected = Array.isArray(destForm.maLoaiHinhList) && destForm.maLoaiHinhList.includes(cat.maLoaiHinh);
                return (
                  <button
                    key={cat.maLoaiHinh}
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>{cat.ten}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nhóm 6: Mô tả tổng quan, lịch sử và văn hóa của địa danh */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Mô tả tổng quan, lịch sử &amp; văn hóa
            </label>
            <textarea
              rows={4}
              placeholder="Nhập thông tin giới thiệu tổng quan, lịch sử hình thành, nét đẹp văn hóa và trải nghiệm nổi bật của địa danh..."
              value={destForm.moTa || ''}
              onChange={(e) => setDestForm({ ...destForm, moTa: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400 leading-relaxed resize-y"
            />
          </div>
        </form>

        {/* Thanh chân modal chứa nút hủy bỏ và nút lưu thông tin */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/70 border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2.5 px-6 rounded-xl text-sm flex items-center gap-2 shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{destForm.imageFile ? 'Đang tải ảnh & lưu...' : 'Đang lưu...'}</span>
              </>
            ) : (
              <>
                <Save size={16} />
                <span>{editingDestination ? 'Lưu thay đổi' : 'Thêm địa danh'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DestinationModal;
