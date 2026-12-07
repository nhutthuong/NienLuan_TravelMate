// Modal thêm mới và chỉnh sửa Điểm Check-in (điểm tham quan) trong trang quản trị
import React, { useRef, useState, useEffect } from 'react';
import {
  X,
  Plus,
  Save,
  MapPin,
  Clock,
  Ticket,
  Sparkles,
  Info,
  UploadCloud,
  CheckCircle2,
  RefreshCw,
  Image as ImageIcon,
  Compass,
  Navigation,
  Activity,
  Star,
  Trash2,
  Link as LinkIcon,
  AlertCircle,
  Wand2,
} from 'lucide-react';
import ActivityIconPicker from './ActivityIconPicker';
import { getActivityIconMeta, suggestActivityIcon } from '../../utils/activityIcons';

// Danh sách loại hình du lịch mặc định dùng dự phòng khi chưa tải được từ API
const DEFAULT_CATEGORIES = [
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

// Danh sách hoạt động trải nghiệm phổ biến mặc định để chọn nhanh
const DEFAULT_ACTIVITIES = [
  { maHoatDong: 'HD0001', ten: 'Chèo thuyền Kayak', icon: 'anchor' },
  { maHoatDong: 'HD0002', ten: 'Đi cáp treo ngắm cảnh', icon: 'eye' },
  { maHoatDong: 'HD0003', ten: 'Trekking & Leo núi', icon: 'footprints' },
  { maHoatDong: 'HD0004', ten: 'Lặn ngắm san hô', icon: 'waves' },
  { maHoatDong: 'HD0005', ten: 'Thưởng thức ẩm thực đường phố', icon: 'utensils' },
  { maHoatDong: 'HD0006', ten: 'Chiêm bái cầu an', icon: 'landmark' },
  { maHoatDong: 'HD0007', ten: 'Đi thuyền nan vãn cảnh', icon: 'anchor' },
  { maHoatDong: 'HD0008', ten: 'Trượt cát & Lái xe địa hình ATV', icon: 'zap' },
  { maHoatDong: 'HD0009', ten: 'Chụp ảnh check-in hoàng hôn', icon: 'camera' },
  { maHoatDong: 'HD0010', ten: 'Khám phá hang động thạch nhũ', icon: 'mountain' },
];

/**
 * Component hộp thoại quản lý Điểm Check-in (điểm tham quan).
 * Hỗ trợ quản lý thông tin cơ bản, bộ sưu tập nhiều ảnh, loại hình du lịch và danh sách hoạt động trải nghiệm.
 */
const CheckInSpotModal = ({
  isOpen,
  onClose,
  editingCheckIn,
  checkInForm,
  setCheckInForm,
  destinations = [],
  availableCategories = DEFAULT_CATEGORIES,
  availableActivities = DEFAULT_ACTIVITIES,
  onSave,
  isSaving = false,
}) => {
  // Tham chiếu tới thẻ input tải nhiều tệp ảnh bị ẩn
  const fileInputRef = useRef(null);
  // Trạng thái bật/tắt và giá trị ô nhập URL ảnh thủ công
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [manualUrlInput, setManualUrlInput] = useState('');
  // Các trạng thái phục vụ thêm mới một hoạt động trải nghiệm riêng (tên, ghi chú, biểu tượng)
  const [newActivityInput, setNewActivityInput] = useState('');
  const [newActivityNoteInput, setNewActivityNoteInput] = useState('');
  const [newActivityIcon, setNewActivityIcon] = useState('sparkles');
  // Đánh dấu người dùng đã tự chọn icon thủ công hay chưa để tránh tự động ghi đè khi gõ tên
  const [isCustomIconManual, setIsCustomIconManual] = useState(false);
  // Các trạng thái thông báo lỗi tải ảnh, hoạt động và kiểm tra dữ liệu biểu mẫu
  const [uploadError, setUploadError] = useState(null);
  const [activityError, setActivityError] = useState(null);
  const [nameError, setNameError] = useState('');
  const [formError, setFormError] = useState('');

  // Đặt lại toàn bộ trạng thái lỗi và ô nhập phụ mỗi khi mở modal hoặc đổi điểm check-in đang sửa
  useEffect(() => {
    if (isOpen) {
      setNameError('');
      setFormError('');
      setUploadError(null);
      setActivityError(null);
      setNewActivityInput('');
      setNewActivityNoteInput('');
      setNewActivityIcon('sparkles');
      setIsCustomIconManual(false);
    }
  }, [isOpen, editingCheckIn]);

  // Không hiển thị modal khi trạng thái mở đang tắt
  if (!isOpen) return null;

  // Lấy danh sách loại hình và hoạt động từ props, nếu rỗng thì dùng danh sách mặc định
  const categoriesList = availableCategories.length > 0 ? availableCategories : DEFAULT_CATEGORIES;
  const activitiesList = availableActivities.length > 0 ? availableActivities : DEFAULT_ACTIVITIES;

  // Chuẩn hóa danh sách hình ảnh: ưu tiên mảng mediaList, dự phòng bằng trường image đơn lẻ cũ
  const mediaList = Array.isArray(checkInForm.mediaList) && checkInForm.mediaList.length > 0
    ? checkInForm.mediaList
    : (checkInForm.image ? [{ url: checkInForm.image, type: 'image' }] : []);

  // Xử lý chọn một hoặc nhiều tệp ảnh từ máy tính và thêm vào bộ sưu tập
  const handleMultipleFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadError(null);
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    const newItems = [];
    const errors = [];

    // Kiểm tra định dạng và dung lượng tối đa 10MB cho từng tệp ảnh
    for (const file of files) {
      if (!validTypes.includes(file.type)) {
        errors.push(`Tệp "${file.name}" không hợp lệ (chỉ hỗ trợ JPG, PNG, WEBP).`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        errors.push(`Tệp "${file.name}" vượt quá 10MB.`);
        continue;
      }
      newItems.push({
        file,
        preview: URL.createObjectURL(file),
        url: '',
        type: 'image',
      });
    }

    if (errors.length > 0) {
      setUploadError(errors.join(' '));
    }

    if (newItems.length > 0) {
      let currentMedia = Array.isArray(checkInForm.mediaList) ? [...checkInForm.mediaList] : [];
      // Gỡ ảnh mẫu mặc định nếu đó là phần tử duy nhất trước khi thêm ảnh thật
      if (currentMedia.length === 1 && currentMedia[0].url === '/images/vinh_ha_long.jpg' && !currentMedia[0].file) {
        currentMedia = [];
      }
      const updatedMedia = [...currentMedia, ...newItems];
      setCheckInForm({
        ...checkInForm,
        mediaList: updatedMedia,
        image: updatedMedia[0]?.url || updatedMedia[0]?.preview || checkInForm.image,
      });
    }

    // Xóa giá trị input để người dùng có thể chọn lại cùng một tệp nếu cần
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Thêm hình ảnh vào bộ sưu tập bằng đường dẫn URL nhập thủ công
  const handleAddManualUrl = () => {
    const trimmed = manualUrlInput.trim();
    if (!trimmed) return;
    const currentMedia = Array.isArray(checkInForm.mediaList) ? [...checkInForm.mediaList] : [];
    const updatedMedia = [...currentMedia, { url: trimmed, type: 'image' }];
    setCheckInForm({
      ...checkInForm,
      mediaList: updatedMedia,
      image: updatedMedia[0]?.url || checkInForm.image,
    });
    setManualUrlInput('');
    setShowManualUrl(false);
  };

  // Đưa hình ảnh tại vị trí index lên đầu danh sách để làm ảnh đại diện chính
  const handleSetPrimaryMedia = (index) => {
    if (index === 0) return;
    const currentMedia = Array.isArray(checkInForm.mediaList) ? [...checkInForm.mediaList] : [];
    if (index >= currentMedia.length) return;
    const targetItem = currentMedia[index];
    currentMedia.splice(index, 1);
    currentMedia.unshift(targetItem);
    setCheckInForm({
      ...checkInForm,
      mediaList: currentMedia,
      image: currentMedia[0]?.url || currentMedia[0]?.preview || checkInForm.image,
    });
  };

  // Xóa một hình ảnh khỏi bộ sưu tập và cập nhật lại ảnh đại diện chính nếu cần
  const handleRemoveMedia = (index) => {
    const currentMedia = Array.isArray(checkInForm.mediaList) ? [...checkInForm.mediaList] : [];
    currentMedia.splice(index, 1);
    setCheckInForm({
      ...checkInForm,
      mediaList: currentMedia,
      image: currentMedia[0]?.url || currentMedia[0]?.preview || '',
    });
  };

  // Bật/tắt một loại hình du lịch trong danh sách maLoaiHinhList
  const handleToggleCategory = (cat) => {
    const currentList = Array.isArray(checkInForm.maLoaiHinhList) ? [...checkInForm.maLoaiHinhList] : [];
    const index = currentList.indexOf(cat.maLoaiHinh);
    if (index > -1) {
      currentList.splice(index, 1);
    } else {
      currentList.push(cat.maLoaiHinh);
    }
    setCheckInForm({ ...checkInForm, maLoaiHinhList: currentList });
  };

  // Chọn hoặc bỏ chọn nhanh một hoạt động trải nghiệm từ danh mục gợi ý có sẵn
  const handleTogglePresetActivity = (preset) => {
    const presetName = preset.ten || preset.name || '';
    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    const index = currentList.findIndex(
      (item) => (typeof item === 'string' ? item : item?.ten || '').toLowerCase() === presetName.toLowerCase()
    );

    if (index > -1) {
      currentList.splice(index, 1);
    } else {
      currentList.push({
        maHoatDong: preset.maHoatDong,
        ten: presetName,
        icon: preset.icon || suggestActivityIcon(presetName),
        ghiChu: '',
        thuTu: currentList.length + 1,
      });
    }
    setCheckInForm({ ...checkInForm, hoatDongList: currentList });
  };

  // Cập nhật tên hoạt động mới và tự động gợi ý biểu tượng nếu người dùng chưa chọn thủ công
  const handleNewActivityNameChange = (val) => {
    setNewActivityInput(val);
    if (!isCustomIconManual) {
      setNewActivityIcon(suggestActivityIcon(val));
    }
  };

  // Kiểm tra trùng lặp và thêm một hoạt động trải nghiệm tùy chỉnh vào danh sách
  const handleAddCustomActivity = () => {
    setActivityError(null);
    const trimmedName = newActivityInput.trim();
    if (!trimmedName) return;

    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    const exists = currentList.some(
      (item) => (typeof item === 'string' ? item : item?.ten || '').toLowerCase() === trimmedName.toLowerCase()
    );

    if (exists) {
      setActivityError('Hoạt động trải nghiệm này đã có trong danh sách.');
      return;
    }

    const chosenIcon = isCustomIconManual ? newActivityIcon : suggestActivityIcon(trimmedName);

    currentList.push({
      ten: trimmedName,
      icon: chosenIcon || 'sparkles',
      ghiChu: newActivityNoteInput.trim(),
      thuTu: currentList.length + 1,
    });
    setCheckInForm({ ...checkInForm, hoatDongList: currentList });
    setNewActivityInput('');
    setNewActivityNoteInput('');
    setNewActivityIcon('sparkles');
    setIsCustomIconManual(false);
  };

  // Cho phép nhấn phím Enter trong ô nhập để thêm nhanh hoạt động mà không gửi biểu mẫu chính
  const handleKeyDownActivity = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomActivity();
    }
  };

  // Cập nhật nội dung ghi chú cho một hoạt động trải nghiệm theo vị trí index
  const handleUpdateActivityNote = (index, noteText) => {
    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    if (index >= 0 && index < currentList.length) {
      const item = currentList[index];
      // Chuẩn hóa nếu phần tử cũ đang ở dạng chuỗi thuần sang dạng đối tượng đầy đủ
      currentList[index] = typeof item === 'string'
        ? { ten: item, icon: suggestActivityIcon(item), ghiChu: noteText, thuTu: index + 1 }
        : { ...item, ghiChu: noteText };
      setCheckInForm({ ...checkInForm, hoatDongList: currentList });
    }
  };

  // Thay đổi biểu tượng (icon) cho một hoạt động trải nghiệm trong danh sách
  const handleUpdateActivityIcon = (index, iconKey) => {
    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    if (index >= 0 && index < currentList.length) {
      const item = currentList[index];
      currentList[index] = typeof item === 'string'
        ? { ten: item, icon: iconKey, ghiChu: '', thuTu: index + 1 }
        : { ...item, icon: iconKey };
      setCheckInForm({ ...checkInForm, hoatDongList: currentList });
    }
  };

  // Tự động gán lại biểu tượng phù hợp theo từ khóa tên cho toàn bộ hoạt động hiện có
  const handleAutoSuggestAllIcons = () => {
    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    const updated = currentList.map((item, idx) => {
      const name = typeof item === 'string' ? item : item?.ten || item?.maHoatDong || '';
      const suggested = suggestActivityIcon(name);
      return typeof item === 'string'
        ? { ten: item, icon: suggested, ghiChu: '', thuTu: idx + 1 }
        : { ...item, icon: suggested };
    });
    setCheckInForm({ ...checkInForm, hoatDongList: updated });
  };

  // Xóa một hoạt động trải nghiệm khỏi danh sách theo chỉ số
  const handleRemoveActivity = (indexToRemove) => {
    const currentList = Array.isArray(checkInForm.hoatDongList) ? [...checkInForm.hoatDongList] : [];
    const updated = currentList.filter((_, idx) => idx !== indexToRemove);
    setCheckInForm({ ...checkInForm, hoatDongList: updated });
  };

  // Tìm đối tượng địa danh gốc đang được chọn tương ứng với locationId
  const selectedLocation = destinations.find(
    (d) => String(d.id) === String(checkInForm.locationId)
  );

  // Kiểm tra tên điểm check-in và địa danh trực thuộc trước khi gọi hàm lưu
  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = (checkInForm.name || '').trim();
    if (!trimmedName) {
      setNameError('Vui lòng điền vào trường này');
      setFormError('Vui lòng nhập tên điểm check-in (điểm tham quan).');
      return;
    }
    if (!checkInForm.locationId) {
      setFormError('Vui lòng chọn địa danh trực thuộc.');
      return;
    }
    setNameError('');
    setFormError('');
    onSave(e);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fadeIn overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 text-slate-800 my-8 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Phần tiêu đề modal và nút đóng */}
        <div className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600">
              <Navigation size={20} />
            </div>
            <h3 className="text-lg font-bold font-heading text-slate-900 flex items-center gap-2">
              {editingCheckIn ? 'Chỉnh sửa Điểm Check-in' : 'Thêm Điểm Check-in Mới'}
              {editingCheckIn && (
                <span className="text-xs font-mono font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-md">
                  #{editingCheckIn.id}
                </span>
              )}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Phần thân biểu mẫu có thanh cuộn dọc */}
        <form noValidate onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Biểu ngữ cảnh báo khi biểu mẫu thiếu thông tin bắt buộc */}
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

          {/* Nhóm 1: Tên điểm check-in và Địa danh trực thuộc */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1 h-5">
                <span>Tên điểm check-in</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={checkInForm.name || ''}
                  onChange={(e) => {
                    setCheckInForm({ ...checkInForm, name: e.target.value });
                    if (nameError) setNameError('');
                    if (formError) setFormError('');
                  }}
                  placeholder="VD: Chợ nổi Cái Răng, Đảo Ti Tốp, Hang Múa..."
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
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1 h-5">
                <span>Thuộc địa danh gốc</span>
                <span className="text-rose-500">*</span>
              </label>
              <select
                value={checkInForm.locationId || ''}
                onChange={(e) => {
                  setCheckInForm({ ...checkInForm, locationId: e.target.value });
                  if (formError) setFormError('');
                }}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all cursor-pointer"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.province ? `(${d.province})` : ''} - #{d.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nhóm 2: Nét nổi bật và Giờ mở cửa tham khảo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <Sparkles size={13} className="text-amber-500 shrink-0" />
                <span>Nét nổi bật</span>
              </label>
              <input
                type="text"
                value={checkInForm.diemNoiBat || ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, diemNoiBat: e.target.value })}
                placeholder="VD: Chợ đầu mối sông nước lớn nhất miền Tây..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <Clock size={13} className="text-slate-400 shrink-0" />
                <span>Giờ mở cửa</span>
              </label>
              <input
                type="text"
                value={checkInForm.bestTime || ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, bestTime: e.target.value })}
                placeholder="VD: 05:00 – 09:00 hoặc 07:30 – 18:00"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Nhóm 3: Giá vé tham quan và Địa chỉ chi tiết */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <Ticket size={13} className="text-emerald-500 shrink-0" />
                <span>Giá vé tham quan</span>
              </label>
              <input
                type="text"
                value={checkInForm.ticketPrice || ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, ticketPrice: e.target.value })}
                placeholder="VD: Miễn phí (thuê thuyền 350.000đ - 500.000đ)"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <MapPin size={13} className="text-sky-500 shrink-0" />
                <span>Địa chỉ chi tiết</span>
              </label>
              <input
                type="text"
                value={checkInForm.diaChi || ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, diaChi: e.target.value })}
                placeholder="VD: Sông Cần Thơ, P. Lê Bình, Q. Cái Răng..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Nhóm 4: Tọa độ GPS (Vĩ độ và Kinh độ) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <Navigation size={13} className="text-slate-400 shrink-0" />
                <span>Vĩ độ</span>
              </label>
              <input
                type="number"
                step="any"
                value={checkInForm.viDo ?? ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, viDo: e.target.value })}
                placeholder="VD: 10.005230"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5 h-5">
                <Compass size={13} className="text-slate-400 shrink-0" />
                <span>Kinh độ</span>
              </label>
              <input
                type="number"
                step="any"
                value={checkInForm.kinhDo ?? ''}
                onChange={(e) => setCheckInForm({ ...checkInForm, kinhDo: e.target.value })}
                placeholder="VD: 105.748390"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Nhóm 5: Mô tả chi tiết và trải nghiệm tại điểm check-in */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Mô tả chi tiết & trải nghiệm
            </label>
            <textarea
              rows="3"
              value={checkInForm.desc || ''}
              onChange={(e) => setCheckInForm({ ...checkInForm, desc: e.target.value })}
              placeholder="Mô tả cụ thể về trải nghiệm thú vị, câu chuyện lịch sử, các điểm cần lưu ý khi tham quan điểm check-in này..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-all placeholder:text-slate-400 resize-none"
            />
          </div>

          {/* Nhóm 6: Bộ sưu tập hình ảnh của điểm tham quan (MediaDiemThamQuan) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon size={14} className="text-sky-600" />
                <span>Bộ sưu tập hình ảnh <span className="text-rose-500">*</span></span>
              </label>
              <span className="text-xs text-slate-500">
                Đã có: <strong className="text-sky-600 font-semibold">{mediaList.length}</strong> hình ảnh
              </span>
            </div>

            <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
              Tải lên các hình ảnh của điểm tham quan. Ảnh đầu tiên (vị trí số 1) sẽ là <strong>Ảnh đại diện chính (Cover/Thumbnail)</strong>. Bạn có thể nhấn <em>"Đặt làm ảnh chính"</em> để đổi ảnh bìa.
            </p>

            {/* Ô chọn nhiều tệp ảnh ẩn, được kích hoạt bởi nút tải ảnh bên dưới */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/jpg,image/webp"
              className="hidden"
              onChange={handleMultipleFilesChange}
            />

            {/* Thanh công cụ tải ảnh */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <UploadCloud size={15} />
                <span>Tải ảnh từ máy tính (chọn 1 hoặc nhiều ảnh)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowManualUrl(!showManualUrl)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <LinkIcon size={13} />
                <span>{showManualUrl ? 'Đóng nhập URL' : 'Thêm bằng URL ảnh'}</span>
              </button>
            </div>

            {uploadError && (
              <div className="p-3 mb-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-600 flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0 text-rose-500" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Form nhập URL thủ công */}
            {showManualUrl && (
              <div className="p-3 mb-3 bg-slate-50 rounded-xl border border-slate-200 flex gap-2">
                <input
                  type="text"
                  placeholder="Dán đường dẫn URL ảnh (VD: /images/vinh_ha_long.jpg hoặc https://...)"
                  value={manualUrlInput}
                  onChange={(e) => setManualUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddManualUrl();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={handleAddManualUrl}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Thêm URL
                </button>
              </div>
            )}

            {/* Lưới hiển thị các hình ảnh trong bộ sưu tập hoặc trạng thái trống */}
            {mediaList.length === 0 ? (
              <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center text-slate-400 bg-slate-50/50">
                <ImageIcon size={32} className="mx-auto mb-2 text-slate-300" />
                <p className="text-xs font-medium">Chưa có hình ảnh nào trong bộ sưu tập.</p>
                <p className="text-[11px] text-slate-400 mt-1">Bấm nút "Tải ảnh từ máy tính" ở trên để thêm ảnh đại diện.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-3 bg-slate-50/70 rounded-2xl border border-slate-200/90 max-h-72 overflow-y-auto">
                {mediaList.map((item, idx) => {
                  const isPrimary = idx === 0;
                  const imgSrc = item.preview || item.url || '/images/vinh_ha_long.jpg';
                  return (
                    <div
                      key={idx}
                      className={`relative group rounded-xl overflow-hidden border bg-white shadow-xs transition-all ${
                        isPrimary ? 'ring-2 ring-sky-500 border-sky-500' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Ảnh thu nhỏ của mục media */}
                      <div className="w-full h-24 overflow-hidden bg-slate-100">
                        <img
                          src={imgSrc}
                          alt={`Media ${idx + 1}`}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/images/vinh_ha_long.jpg';
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>

                      {/* Nhãn ảnh chính hoặc nút đặt làm ảnh chính kèm nút xóa */}
                      <div className="p-1.5 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                        {isPrimary ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded-md">
                            <Star size={10} className="fill-sky-600 text-sky-600" />
                            <span>Ảnh chính</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryMedia(idx)}
                            className="text-[10px] font-medium text-slate-500 hover:text-sky-600 hover:underline cursor-pointer truncate"
                            title="Đặt làm ảnh đại diện chính"
                          >
                            Đặt làm ảnh chính
                          </button>
                        )}

                        {/* Nút xóa riêng từng hình ảnh khỏi bộ sưu tập */}
                        <button
                          type="button"
                          onClick={() => handleRemoveMedia(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer shrink-0"
                          title="Xóa ảnh này khỏi bộ sưu tập"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      {/* Nhãn đánh dấu tệp ảnh mới chọn từ máy tính chưa tải lên máy chủ */}
                      {item.file && (
                        <span className="absolute top-1.5 left-1.5 bg-emerald-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                          Mới chọn
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Nhóm 7: Phân loại loại hình du lịch phù hợp (DiemThamQuan_LoaiHinh) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                <Compass size={14} className="text-sky-600" />
                <span>Loại hình du lịch phù hợp</span>
              </label>
              <span className="text-xs text-slate-500">
                Đã chọn: <strong className="text-sky-600 font-semibold">{checkInForm.maLoaiHinhList?.length || 0}</strong> loại hình
              </span>
            </div>
            <div className="flex flex-wrap gap-2 p-3 bg-slate-50/80 rounded-2xl border border-slate-200">
              {categoriesList.map((cat) => {
                const isSelected = Array.isArray(checkInForm.maLoaiHinhList) && checkInForm.maLoaiHinhList.includes(cat.maLoaiHinh);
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

          {/* Nhóm 8: Danh sách hoạt động trải nghiệm tại điểm check-in */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Activity size={14} className="text-amber-600" />
                <span>Hoạt động trải nghiệm</span>
              </label>
              <span className="text-xs text-slate-500">
                Đã gán: <strong className="text-amber-600 font-semibold">{checkInForm.hoatDongList?.length || 0}</strong> trải nghiệm
              </span>
            </div>

            {/* Gợi ý chọn nhanh từ danh mục có sẵn */}
            <div>
              <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                Chọn nhanh từ danh mục trải nghiệm phổ biến:
              </span>
              <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50/80 rounded-2xl border border-slate-200/90 max-h-36 overflow-y-auto">
                {activitiesList.map((preset) => {
                  const presetName = preset.ten || preset.name;
                  const presetIconMeta = getActivityIconMeta(preset.icon || suggestActivityIcon(presetName));
                  const PresetIconComp = presetIconMeta.Component;
                  const isSelected = Array.isArray(checkInForm.hoatDongList) && checkInForm.hoatDongList.some(
                    (item) => (typeof item === 'string' ? item : item?.ten || '').toLowerCase() === presetName.toLowerCase()
                  );
                  return (
                    <button
                      key={preset.maHoatDong || presetName}
                      type="button"
                      onClick={() => handleTogglePresetActivity(preset)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-medium transition-all cursor-pointer border flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300 hover:bg-amber-50/40'
                      }`}
                    >
                      <PresetIconComp className={`w-3 h-3 shrink-0 ${isSelected ? 'text-amber-100' : presetIconMeta.colorClass}`} />
                      <span>{presetName}</span>
                      {isSelected && <span className="text-[10px] ml-0.5">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Biểu mẫu thêm hoạt động trải nghiệm riêng kèm chọn biểu tượng và ghi chú */}
            <div className="p-3.5 bg-amber-50/40 rounded-2xl border border-amber-200/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-amber-900">
                  Thêm hoạt động trải nghiệm riêng biệt &amp; Ghi chú:
                </span>
                <span className="text-[11px] text-amber-700/90">
                  Tự gợi ý icon theo tên - bấm vào icon để chọn lại
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex items-center gap-2 flex-[1.5] min-w-0">
                  <ActivityIconPicker
                    value={newActivityIcon}
                    onChange={(iconKey) => {
                      setNewActivityIcon(iconKey);
                      setIsCustomIconManual(true);
                    }}
                    title="Chọn biểu tượng cho hoạt động mới"
                  />
                  <input
                    type="text"
                    value={newActivityInput}
                    onChange={(e) => handleNewActivityNameChange(e.target.value)}
                    onKeyDown={handleKeyDownActivity}
                    placeholder="Tên hoạt động (VD: Đi xuồng ba lá...)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={newActivityNoteInput}
                    onChange={(e) => setNewActivityNoteInput(e.target.value)}
                    onKeyDown={handleKeyDownActivity}
                    placeholder="Ghi chú (VD: Khung giờ, giá...)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="sm:w-20 shrink-0">
                  <button
                    type="button"
                    onClick={handleAddCustomActivity}
                    className="w-full h-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Plus size={14} />
                    <span>Thêm</span>
                  </button>
                </div>
              </div>

              {activityError && (
                <div className="mt-2 text-xs text-rose-600 font-semibold flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{activityError}</span>
                </div>
              )}
            </div>

            {/* Danh sách các hoạt động đã gán cho điểm check-in */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600">
                  Danh sách hoạt động của điểm tham quan ({checkInForm.hoatDongList?.length || 0}):
                </span>
                {Array.isArray(checkInForm.hoatDongList) && checkInForm.hoatDongList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoSuggestAllIcons}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                    title="Tự động chọn icon phù hợp theo từ khóa cho toàn bộ danh sách"
                  >
                    <Wand2 size={12} />
                    <span>Tự gợi ý icon theo tên</span>
                  </button>
                )}
              </div>

              {(!checkInForm.hoatDongList || checkInForm.hoatDongList.length === 0) ? (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center text-xs text-slate-400 italic">
                  Chưa có hoạt động trải nghiệm nào. Hãy chọn từ danh mục mẫu ở trên hoặc nhập trải nghiệm riêng.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto p-1">
                  {checkInForm.hoatDongList.map((item, idx) => {
                    const activityName = typeof item === 'string' ? item : item?.ten || item?.maHoatDong || '';
                    const activityNote = typeof item === 'object' ? (item?.ghiChu || '') : '';
                    const activityIcon = typeof item === 'object' ? (item?.icon || 'sparkles') : 'sparkles';
                    return (
                      <div
                        key={idx}
                        className="p-2.5 bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:border-amber-300 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-5 h-5 rounded-md bg-amber-100 text-amber-800 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <ActivityIconPicker
                            compact
                            value={activityIcon}
                            onChange={(nextIcon) => handleUpdateActivityIcon(idx, nextIcon)}
                            title="Đổi biểu tượng hoạt động"
                          />
                          <span className="text-xs font-bold text-slate-800 truncate" title={activityName}>
                            {activityName}
                          </span>
                        </div>

                        {/* Ô nhập hoặc chỉnh sửa ghi chú riêng cho từng hoạt động */}
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={activityNote}
                            onChange={(e) => handleUpdateActivityNote(idx, e.target.value)}
                            placeholder="Thêm ghi chú trải nghiệm..."
                            className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder-slate-400"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveActivity(idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="Xóa trải nghiệm này"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Thanh chân biểu mẫu chứa nút hủy bỏ và nút lưu điểm check-in */}
          <div className="pt-4 border-t border-slate-100 flex justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/70 border border-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2.5 px-6 rounded-xl text-sm flex items-center gap-2 shadow-md hover:shadow-lg transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{mediaList.some(m => m.file) ? 'Đang tải ảnh & lưu...' : 'Đang lưu...'}</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>{editingCheckIn ? 'Lưu thay đổi' : 'Thêm điểm check-in'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CheckInSpotModal;
