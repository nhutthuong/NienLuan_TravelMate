// Trang quản trị hệ thống TravelMate: quản lý địa danh, điểm check-in, khách sạn/dịch vụ,
// kiểm duyệt đánh giá, quản lý người dùng và xem thống kê nhận diện AI ResNet50.
import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Trash2,
  X,
  Loader2,
  Sparkles,
  ShieldAlert,
  AlertCircle,
  Edit3,
  Lock,
  Unlock
} from 'lucide-react';

import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import AdminMetrics from '../components/admin/AdminMetrics';
import DestinationsTab from '../components/admin/DestinationsTab';
import DestinationModal from '../components/admin/DestinationModal';
import CheckInSpotsTab from '../components/admin/CheckInSpotsTab';
import CheckInSpotModal from '../components/admin/CheckInSpotModal';
import ServicesTab from '../components/admin/ServicesTab';
import ServiceModal from '../components/admin/ServiceModal';
import ReviewsTab from '../components/admin/ReviewsTab';
import UsersTab from '../components/admin/UsersTab';
import AnalyticsTab from '../components/admin/AnalyticsTab';
import api from '../services/api';

const Admin = () => {
  // Trạng thái điều hướng và bố cục giao diện quản trị
  const [activeTab, setActiveTab] = useState('destinations'); // Tab đang mở: 'destinations', 'checkins', 'services', 'reviews', 'users', 'analytics'
  const [searchQuery, setSearchQuery] = useState(''); // Từ khóa lọc dữ liệu trên từng tab
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false); // Trạng thái thu gọn hoặc mở rộng thanh điều hướng bên trái

  // Trạng thái lưu trữ dữ liệu chính (khởi tạo rỗng, đồng bộ trực tiếp từ cơ sở dữ liệu qua API)
  const [destinations, setDestinations] = useState([]);
  const [services, setServices] = useState([]);
  const [checkInSpots, setCheckInSpots] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null); // Dữ liệu thống kê tổng quan và hiệu năng AI
  const [isDataLoading, setIsDataLoading] = useState(true); // Cờ hiển thị trạng thái đang tải dữ liệu ban đầu

  // Các hộp thoại thông báo và xác nhận lịch sự thay thế cho alert / confirm mặc định của trình duyệt
  const [aiProtectedDest, setAiProtectedDest] = useState(null); // Khi quản trị viên bấm xóa một trong 10 địa danh gốc của AI
  const [destToDelete, setDestToDelete] = useState(null);       // Địa danh mở rộng đang chờ xác nhận xóa
  const [isDeletingDest, setIsDeletingDest] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState(null); // Khách sạn / dịch vụ đang chờ xác nhận xóa
  const [isDeletingService, setIsDeletingService] = useState(false);
  const [reviewToDelete, setReviewToDelete] = useState(null);   // Đánh giá / bình luận đang chờ xác nhận xóa
  const [isDeletingReview, setIsDeletingReview] = useState(false);
  const [adminProtectedNotice, setAdminProtectedNotice] = useState(false); // Cảnh báo khi cố khóa tài khoản quản trị viên khác
  const [userToToggle, setUserToToggle] = useState(null);       // Tài khoản người dùng đang chờ xác nhận khóa hoặc mở khóa
  const [isTogglingUser, setIsTogglingUser] = useState(false);
  const [generalNotice, setGeneralNotice] = useState(null);     // Hộp thoại thông báo lỗi hoặc cảnh báo chung dạng { title, message }

  // Trạng thái hộp thoại và biểu mẫu quản lý Địa danh
  const [editingDestination, setEditingDestination] = useState(null); // Null là thêm mới, có giá trị là đang chỉnh sửa địa danh tương ứng
  const [isDestModalOpen, setIsDestModalOpen] = useState(false);
  const [allCategories, setAllCategories] = useState([]); // Danh mục loại hình du lịch dùng chung cho địa danh, điểm check-in và khách sạn
  const [isSavingDest, setIsSavingDest] = useState(false);
  const [destForm, setDestForm] = useState({
    id: '',
    name: '',
    province: '',
    danhHieu: '',
    moTa: '',
    viDo: '',
    kinhDo: '',
    quyMo: '',
    thoiDiemLyTuong: '',
    image: '/images/vinh_ha_long.jpg',
    maLoaiHinhList: ['LH0001'],
    categories: ['Thiên nhiên'],
  });

  // Trạng thái hộp thoại và biểu mẫu quản lý Điểm Check-in con
  const [editingCheckIn, setEditingCheckIn] = useState(null);
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [allActivities, setAllActivities] = useState([]); // Danh sách hoạt động trải nghiệm gợi ý từ cơ sở dữ liệu
  const [isSavingCheckIn, setIsSavingCheckIn] = useState(false);
  const [spotToDelete, setSpotToDelete] = useState(null); // Điểm check-in đang chờ xác nhận xóa
  const [isDeletingCheckIn, setIsDeletingCheckIn] = useState(false);
  const [checkInForm, setCheckInForm] = useState({
    id: '',
    name: '',
    locationId: 'DD0001',
    desc: '',
    diemNoiBat: '',
    diaChi: '',
    viDo: '',
    kinhDo: '',
    ticketPrice: 'Miễn phí',
    bestTime: '08:00 – 17:00',
    image: '/images/vinh_ha_long.jpg',
    imageFile: null,
    imagePreview: null,
    maLoaiHinhList: ['LH0001'],
    hoatDongList: [],
  });

  // Trạng thái hộp thoại và biểu mẫu quản lý Khách sạn / Dịch vụ
  const [editingService, setEditingService] = useState(null);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isSavingService, setIsSavingService] = useState(false);
  const [allAmenities, setAllAmenities] = useState([]); // Danh sách tiện nghi khách sạn lấy từ cơ sở dữ liệu
  const [serviceForm, setServiceForm] = useState({
    name: '',
    locationId: 'DD0001',
    soSao: 5.0,
    diemNoiBat: '',
    diaChi: '',
    viDo: '',
    kinhDo: '',
    price: 1500000,
    donViTinh: '/đêm',
    affiliateUrl: 'https://www.agoda.com',
    moTa: '',
    image: '/images/vinh_ha_long.jpg',
    mediaList: [],
    maLoaiHinhList: ['LH0004'],
    tienNghiList: ['TN0001', 'TN0002'],
  });

  // ================= NẠP DỮ LIỆU TỪ BACKEND API =================
  // Tải đồng thời toàn bộ dữ liệu quản trị khi trang vừa được gắn vào cây DOM
  useEffect(() => {
    let isMounted = true; // Cờ kiểm tra component còn tồn tại để tránh cập nhật state sau khi hủy gắn
    setIsDataLoading(true);

    const loadAllData = async () => {
      try {
        // Dùng Promise.allSettled để một API gặp lỗi không làm gián đoạn việc tải các mục dữ liệu khác
        const [catsRes, actsRes, amensRes, locsRes, attsRes, hotsRes, revsRes, usrsRes, statsRes] = await Promise.allSettled([
          api.locations?.getCategories ? api.locations.getCategories() : Promise.resolve([]),
          api.locations?.getActivities ? api.locations.getActivities() : Promise.resolve([]),
          api.locations?.getAmenities ? api.locations.getAmenities() : Promise.resolve([]),
          api.locations.getAll(),
          api.attractions.getAll(),
          api.hotels.getAll(),
          api.admin.getReviews(),
          api.admin.getUsers(),
          api.admin.getStats(),
        ]);

        if (!isMounted) return;

        // 0. Danh mục loại hình, hoạt động và tiện nghi dùng chung cho các biểu mẫu
        if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) {
          setAllCategories(catsRes.value);
        }
        if (actsRes.status === 'fulfilled' && Array.isArray(actsRes.value)) {
          setAllActivities(actsRes.value);
        }
        if (amensRes.status === 'fulfilled' && Array.isArray(amensRes.value)) {
          // Loại bỏ các tiện nghi phòng tập gym/fitness không thuộc nhóm tiện nghi hiển thị chính
          const cleanAmens = amensRes.value.filter(
            (a) => !a.ten?.toLowerCase().includes('gym') && !a.ten?.toLowerCase().includes('fitness')
          );
          setAllAmenities(cleanAmens);
        }

        // 1. Ánh xạ danh sách địa danh từ định dạng API sang cấu trúc giao diện quản trị
        if (locsRes.status === 'fulfilled' && Array.isArray(locsRes.value)) {
          const mappedLocs = locsRes.value.map((loc) => ({
            id: loc.maDiaDiem || loc.id,
            name: loc.ten || loc.tenDiaDiem || loc.name,
            province: loc.tinhThanh || loc.location || '',
            danhHieu: loc.danhHieu || '',
            moTa: loc.moTa || loc.desc || '',
            viDo: loc.viDo !== undefined && loc.viDo !== null ? loc.viDo : '',
            kinhDo: loc.kinhDo !== undefined && loc.kinhDo !== null ? loc.kinhDo : '',
            quyMo: loc.quyMo || '',
            thoiDiemLyTuong: loc.thoiDiemLyTuong || '',
            image: loc.anhUrl || loc.anh_url || loc.hinhAnh || loc.image || '/images/vinh_ha_long.jpg',
            categories: Array.isArray(loc.loaiHinh) ? loc.loaiHinh : [],
            maLoaiHinhList: Array.isArray(loc.maLoaiHinh) ? loc.maLoaiHinh : [],
            category: (Array.isArray(loc.loaiHinh) && loc.loaiHinh[0]) || loc.theLoai || loc.category || 'Thiên nhiên',
            totalHotels: loc.totalHotels || 0,
            totalAttractions: loc.totalAttractions || 0,
            status: 'Active',
          }));
          setDestinations(mappedLocs);
        }

        // 2. Ánh xạ danh sách điểm tham quan / check-in con trực thuộc từng địa danh
        if (attsRes.status === 'fulfilled' && Array.isArray(attsRes.value)) {
          const mappedAtts = attsRes.value.map((att) => ({
            id: att.maDiemTQ || att.id,
            name: att.ten || att.name,
            locationId: att.maDiaDiem || att.locationId,
            locationName: att.tenDiaDiem || '',
            desc: att.moTa || att.desc || '',
            diemNoiBat: att.diemNoiBat || '',
            diaChi: att.diaChi || '',
            viDo: att.viDo !== undefined && att.viDo !== null ? att.viDo : '',
            kinhDo: att.kinhDo !== undefined && att.kinhDo !== null ? att.kinhDo : '',
            image: att.anhDaiDien || att.hinhAnh || att.image || '/images/vinh_ha_long.jpg',
            ticketPrice: att.giaVe || att.ticketPrice || 'Miễn phí',
            bestTime: att.gioMoCua || att.bestTime || '08:00 – 17:00',
            loaiHinh: Array.isArray(att.loaiHinh) ? att.loaiHinh : [],
            maLoaiHinhList: Array.isArray(att.maLoaiHinh) ? att.maLoaiHinh : [],
            hoatDongList: Array.isArray(att.hoatDong) ? att.hoatDong : [],
          }));
          setCheckInSpots(mappedAtts);
        }

        // 3. Ánh xạ danh sách khách sạn / dịch vụ lưu trú kèm định dạng giá tiền và danh sách tiện nghi
        if (hotsRes.status === 'fulfilled' && Array.isArray(hotsRes.value)) {
          const mappedHots = hotsRes.value.map((hotel) => ({
            id: hotel.maKhachSan || hotel.id,
            name: hotel.ten || hotel.name,
            locationId: hotel.maDiaDiem || hotel.locationId,
            locationName: hotel.tenDiaDiem || '',
            tinhThanh: hotel.tinhThanh || '',
            soSao: parseFloat(hotel.soSao || 5.0),
            rating: parseFloat(hotel.diemDanhGia || hotel.soSao || 5.0),
            soDanhGia: hotel.soDanhGia || 0,
            giaThamKhao: hotel.giaThamKhao || 0,
            price: hotel.giaThamKhao ? new Intl.NumberFormat('vi-VN').format(hotel.giaThamKhao) + 'đ' : (hotel.price || '1.500.000đ'),
            donViTinh: hotel.donViTinh || '/đêm',
            diemNoiBat: hotel.diemNoiBat || '',
            diaChi: hotel.diaChi || '',
            viDo: hotel.viDo !== undefined && hotel.viDo !== null ? hotel.viDo : '',
            kinhDo: hotel.kinhDo !== undefined && hotel.kinhDo !== null ? hotel.kinhDo : '',
            moTa: hotel.moTa || '',
            image: hotel.anhDaiDien || hotel.hinhAnh || hotel.image || '/images/vinh_ha_long.jpg',
            affiliateUrl: hotel.bookingUrl || hotel.booking_url || hotel.affiliateUrl || 'https://www.agoda.com',
            tags: Array.isArray(hotel.loaiHinh) && hotel.loaiHinh.length > 0 ? hotel.loaiHinh : ['Nghỉ dưỡng'],
            maLoaiHinhList: Array.isArray(hotel.maLoaiHinh) ? hotel.maLoaiHinh : [],
            coreAmenities: Array.isArray(hotel.tienNghi) && hotel.tienNghi.length > 0
              ? hotel.tienNghi.map((tn) => typeof tn === 'object' ? tn.ten : tn)
              : ['Hồ bơi vô cực view biển/núi', 'Spa & Trị liệu thảo mộc'],
            tienNghiList: Array.isArray(hotel.tienNghi)
              ? hotel.tienNghi.map((tn) => typeof tn === 'object' ? tn.maTienNghi : tn)
              : [],
            status: 'Active',
          }));
          setServices(mappedHots);
        }

        // 4. Ánh xạ danh sách đánh giá, chuẩn hóa ảnh đại diện mặc định và thời gian tạo
        if (revsRes.status === 'fulfilled' && revsRes.value) {
          const list = revsRes.value.data || (Array.isArray(revsRes.value) ? revsRes.value : []);
          if (list.length > 0) {
            const mappedRevs = list.map((r) => ({
              id: r.id,
              targetType: r.targetType || r.target_type || 'hotel',
              targetId: r.targetId || r.target_id,
              targetName: r.targetName || r.target_name || '',
              locationName: r.locationName || r.location_name || '',
              userName: r.userName || r.user_name || 'Người dùng',
              userEmail: r.userEmail || r.user_email || '',
              userAvatar: (r.userAvatar || r.user_avatar) && !(r.userAvatar || r.user_avatar).includes('photo-1535713875002')
                ? (r.userAvatar || r.user_avatar)
                : '/images/default-avatar.svg',
              rating: parseFloat(r.rating || 5.0),
              comment: r.comment || '',
              createdAt: r.createdAt ? (typeof r.createdAt === 'string' && r.createdAt.includes('/') ? r.createdAt : new Date(r.createdAt).toLocaleString('vi-VN')) : '20/10/2026',
              status: r.status || 'Approved',
            }));
            setReviews(mappedRevs);
          }
        }

        // 5. Ánh xạ danh sách thành viên cùng số lượt quét AI, mục yêu thích và ngày tham gia
        if (usrsRes.status === 'fulfilled' && usrsRes.value) {
          const list = usrsRes.value.users || (Array.isArray(usrsRes.value) ? usrsRes.value : []);
          if (list.length > 0) {
            const mappedUsrs = list.map((u) => ({
              id: u.manguoidung || u.id,
              name: u.hoten || u.name,
              email: u.email,
              role: u.vaitro || u.role || 'Member',
              scansCount: u.scansCount !== undefined ? u.scansCount : (u.soLuotQuet || u.so_luot_quet || u.scans_count || 0),
              wishlistCount: u.wishlistCount !== undefined ? u.wishlistCount : (u.soYeuThich || u.so_yeu_thich || u.wishlist_count || 0),
              joinedDate: u.created_at ? new Date(u.created_at).toLocaleDateString('vi-VN') : (u.joinedDate || '01/01/2026'),
              status: u.trangthai || u.status || 'Active',
            }));
            setUsers(mappedUsrs);
          }
        }

        // 6. Lưu số liệu thống kê tổng quan và thống kê nhận diện từ máy chủ
        if (statsRes.status === 'fulfilled' && statsRes.value) {
          setStats(statsRes.value);
        }
      } catch (err) {
        console.error('Lỗi khi tải dữ liệu trang quản trị từ CSDL:', err);
      } finally {
        if (isMounted) {
          setIsDataLoading(false);
        }
      }
    };

    loadAllData();

    // Hủy đánh dấu khi component rời khỏi màn hình để ngăn rò rỉ bộ nhớ
    return () => {
      isMounted = false;
    };
  }, []);

  // ================= 1. XỬ LÝ ĐỊA DANH =================
  // Mở hộp thoại thêm mới địa danh và đặt lại toàn bộ trường biểu mẫu về giá trị mặc định
  const handleOpenAddDest = () => {
    setEditingDestination(null);
    setDestForm({
      id: '',
      name: '',
      province: '',
      danhHieu: '',
      moTa: '',
      viDo: '',
      kinhDo: '',
      quyMo: '',
      thoiDiemLyTuong: '',
      image: '/images/vinh_ha_long.jpg',
      imageFile: null,
      imagePreview: null,
      maLoaiHinhList: ['LH0001'],
      categories: ['Thiên nhiên'],
    });
    setIsDestModalOpen(true);
  };

  // Mở hộp thoại chỉnh sửa địa danh và nạp sẵn thông tin hiện có vào biểu mẫu
  const handleOpenEditDest = (dest) => {
    setEditingDestination(dest);

    let maLoaiHinhList = Array.isArray(dest.maLoaiHinhList) && dest.maLoaiHinhList.length > 0
      ? [...dest.maLoaiHinhList]
      : [];

    // Nếu thiếu mảng mã loại hình thì suy ngược lại từ tên thể loại dựa trên danh mục chung
    if (maLoaiHinhList.length === 0 && Array.isArray(dest.categories) && dest.categories.length > 0 && allCategories.length > 0) {
      maLoaiHinhList = allCategories
        .filter(c => dest.categories.includes(c.ten))
        .map(c => c.maLoaiHinh);
    }

    setDestForm({
      id: dest.id,
      name: dest.name || '',
      province: dest.province || '',
      danhHieu: dest.danhHieu || '',
      moTa: dest.moTa || dest.desc || '',
      viDo: dest.viDo !== undefined && dest.viDo !== null ? dest.viDo : '',
      kinhDo: dest.kinhDo !== undefined && dest.kinhDo !== null ? dest.kinhDo : '',
      quyMo: dest.quyMo || '',
      thoiDiemLyTuong: dest.thoiDiemLyTuong || '',
      image: dest.image || '/images/vinh_ha_long.jpg',
      imageFile: null,
      imagePreview: null,
      maLoaiHinhList: maLoaiHinhList,
      categories: Array.isArray(dest.categories) ? [...dest.categories] : (dest.category ? [dest.category] : ['Thiên nhiên']),
    });
    setIsDestModalOpen(true);
  };

  // Lưu địa danh (tạo mới hoặc cập nhật), bao gồm bước tải ảnh đại diện lên máy chủ nếu có tệp mới
  const handleSaveDestination = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setIsSavingDest(true);
    try {
      let finalImageUrl = destForm.image || '/images/vinh_ha_long.jpg';

      // Nếu người dùng chọn tải ảnh mới từ máy tính, tải ảnh lên trước để lấy đường dẫn lưu vào CSDL
      if (destForm.imageFile) {
        const uploadRes = await api.admin.uploadLocationImage(destForm.imageFile);
        if (uploadRes && (uploadRes.url || uploadRes.data?.url)) {
          finalImageUrl = uploadRes.url || uploadRes.data.url;
        }
      }

      // Chuẩn hóa dữ liệu gửi lên API: cắt khoảng trắng thừa và chuyển tọa độ sang kiểu số thực
      const payload = {
        ten: (destForm.name || '').trim(),
        tinhThanh: (destForm.province || '').trim(),
        danhHieu: destForm.danhHieu ? destForm.danhHieu.trim() : null,
        moTa: destForm.moTa ? destForm.moTa.trim() : null,
        viDo: destForm.viDo !== '' && destForm.viDo !== null && !isNaN(Number(destForm.viDo)) ? parseFloat(destForm.viDo) : null,
        kinhDo: destForm.kinhDo !== '' && destForm.kinhDo !== null && !isNaN(Number(destForm.kinhDo)) ? parseFloat(destForm.kinhDo) : null,
        quyMo: destForm.quyMo ? destForm.quyMo.trim() : null,
        thoiDiemLyTuong: destForm.thoiDiemLyTuong ? destForm.thoiDiemLyTuong.trim() : null,
        anhUrl: finalImageUrl,
        maLoaiHinhList: destForm.maLoaiHinhList || [],
      };

      // Kiểm tra bắt buộc hai trường Tên địa danh và Tỉnh/Thành phố
      if (!payload.ten || !payload.tinhThanh) {
        setGeneralNotice({
          title: 'Thông tin chưa đầy đủ',
          message: 'Tên địa danh và Tỉnh/Thành phố là hai trường thông tin bắt buộc.'
        });
        setIsSavingDest(false);
        return;
      }

      if (editingDestination) {
        // Trường hợp cập nhật địa danh đã tồn tại và đồng bộ lại vào danh sách hiển thị
        const res = await api.admin.updateLocation(editingDestination.id, payload);
        const updatedLoc = res?.data;
        setDestinations(prev => prev.map(d => {
          if (String(d.id) === String(editingDestination.id)) {
            return {
              ...d,
              name: payload.ten,
              province: payload.tinhThanh,
              danhHieu: payload.danhHieu || '',
              moTa: payload.moTa || '',
              viDo: payload.viDo !== null && payload.viDo !== undefined ? payload.viDo : '',
              kinhDo: payload.kinhDo !== null && payload.kinhDo !== undefined ? payload.kinhDo : '',
              quyMo: payload.quyMo || '',
              thoiDiemLyTuong: payload.thoiDiemLyTuong || '',
              image: payload.anhUrl,
              categories: updatedLoc?.loaiHinh || (destForm.categories?.length > 0 ? destForm.categories : d.categories),
              maLoaiHinhList: updatedLoc?.maLoaiHinh || (destForm.maLoaiHinhList || d.maLoaiHinhList),
              category: updatedLoc?.loaiHinh?.[0] || destForm.categories?.[0] || d.category || 'Thiên nhiên',
            };
          }
          return d;
        }));
      } else {
        // Trường hợp thêm mới địa danh và nối bản ghi vừa tạo vào danh sách hiện tại
        const res = await api.admin.createLocation(payload);
        const createdLoc = res?.data;
        const createdId = createdLoc?.maDiaDiem || createdLoc?.madiadiem || `DD${String(destinations.length + 1).padStart(4, '0')}`;
        const newDest = {
          id: createdId,
          name: payload.ten,
          province: payload.tinhThanh,
          danhHieu: payload.danhHieu || '',
          moTa: payload.moTa || '',
          viDo: payload.viDo !== null && payload.viDo !== undefined ? payload.viDo : '',
          kinhDo: payload.kinhDo !== null && payload.kinhDo !== undefined ? payload.kinhDo : '',
          quyMo: payload.quyMo || '',
          thoiDiemLyTuong: payload.thoiDiemLyTuong || '',
          image: payload.anhUrl,
          categories: createdLoc?.loaiHinh || (destForm.categories?.length > 0 ? destForm.categories : ['Thiên nhiên']),
          maLoaiHinhList: createdLoc?.maLoaiHinh || (destForm.maLoaiHinhList || ['LH0001']),
          category: createdLoc?.loaiHinh?.[0] || destForm.categories?.[0] || 'Thiên nhiên',
          status: 'Active',
          totalHotels: 0,
          totalAttractions: 0
        };
        setDestinations(prev => [...prev, newDest]);
      }
      setIsDestModalOpen(false);
    } catch (err) {
      setGeneralNotice({
        title: 'Lỗi khi lưu thông tin địa danh',
        message: err.message || 'Không thể lưu thông tin địa danh vào hệ thống.'
      });
    } finally {
      setIsSavingDest(false);
    }
  };

  // Xử lý yêu cầu xóa địa danh: bảo vệ 10 địa danh gốc gắn với mô hình AI ResNet50 (DD0001–DD0010)
  const handleDeleteDestination = (id) => {
    const isAi = (typeof id === 'number' && id <= 10) ||
      (typeof id === 'string' && (
        ['DD0001', 'DD0002', 'DD0003', 'DD0004', 'DD0005', 'DD0006', 'DD0007', 'DD0008', 'DD0009', 'DD0010'].includes(id) ||
        (id.startsWith('DD00') && parseInt(id.replace('DD', ''), 10) <= 10) ||
        (parseInt(id, 10) <= 10)
      ));

    const targetDest = destinations.find(d => String(d.id) === String(id)) || {
      id,
      name: `Địa danh #${id}`,
    };

    // Nếu thuộc 10 địa danh gốc của AI thì hiển thị hộp thoại giải thích thay vì cho xóa
    if (isAi) {
      setAiProtectedDest(targetDest);
      return;
    }

    setDestToDelete(targetDest);
  };

  // Xác nhận xóa hẳn địa danh mở rộng khỏi cơ sở dữ liệu và cập nhật danh sách
  const handleConfirmDeleteDestination = async () => {
    if (!destToDelete) return;
    try {
      setIsDeletingDest(true);
      await api.admin.deleteLocation(destToDelete.id);
      setDestinations(prev => prev.filter(d => String(d.id) !== String(destToDelete.id)));
      setDestToDelete(null);
    } catch (err) {
      setGeneralNotice({
        title: 'Không thể xóa địa danh',
        message: err.message || 'Đã xảy ra lỗi khi xóa địa danh khỏi hệ thống.'
      });
    } finally {
      setIsDeletingDest(false);
    }
  };

  // ================= 2. XỬ LÝ ĐIỂM CHECK-IN CON =================
  // Mở hộp thoại thêm mới điểm check-in con với địa danh mặc định (nếu có truyền vào)
  const handleOpenAddCheckIn = (defaultLocId) => {
    setEditingCheckIn(null);
    setCheckInForm({
      id: '',
      name: '',
      locationId: defaultLocId || destinations[0]?.id || 'DD0001',
      desc: '',
      diemNoiBat: '',
      diaChi: '',
      viDo: '',
      kinhDo: '',
      ticketPrice: 'Miễn phí',
      bestTime: '08:00 – 17:00',
      image: '',
      mediaList: [],
      maLoaiHinhList: ['LH0001'],
      hoatDongList: [],
    });
    setIsCheckInModalOpen(true);
  };

  // Mở hộp thoại chỉnh sửa điểm check-in: nạp nhanh dữ liệu cơ bản rồi gọi API lấy chi tiết đầy đủ (bộ ảnh, hoạt động)
  const handleOpenEditCheckIn = async (spot) => {
    setEditingCheckIn(spot);
    // Khởi tạo danh sách ảnh tạm thời từ dữ liệu đã có trên bảng (bỏ qua URL blob tạm thời)
    const initialMedia = Array.isArray(spot.mediaList) && spot.mediaList.length > 0
      ? spot.mediaList
      : (spot.image && !spot.image.startsWith('blob:') ? [{ url: spot.image, type: 'image', thuTu: 1 }] : []);

    // Chuẩn hóa danh sách hoạt động về cùng định dạng đối tượng để biểu mẫu chỉnh sửa dễ thao tác
    const initialHoatDong = Array.isArray(spot.hoatDongList)
      ? spot.hoatDongList.map((h, idx) =>
          typeof h === 'string'
            ? { ten: h, icon: 'sparkles', ghiChu: '', thuTu: idx + 1 }
            : {
                maHoatDong: h.maHoatDong || h.mahoatdong,
                ten: h.ten || h.name || '',
                icon: h.icon || 'sparkles',
                ghiChu: h.ghiChu || h.ghichu || '',
                thuTu: h.thuTu || h.thutu || idx + 1,
              }
        )
      : [];

    setCheckInForm({
      id: spot.id,
      name: spot.name || '',
      locationId: spot.locationId || destinations[0]?.id || 'DD0001',
      desc: spot.desc || '',
      diemNoiBat: spot.diemNoiBat || '',
      diaChi: spot.diaChi || '',
      viDo: spot.viDo !== undefined && spot.viDo !== null ? spot.viDo : '',
      kinhDo: spot.kinhDo !== undefined && spot.kinhDo !== null ? spot.kinhDo : '',
      ticketPrice: spot.ticketPrice || 'Miễn phí',
      bestTime: spot.bestTime || '08:00 – 17:00',
      image: spot.image || '/images/vinh_ha_long.jpg',
      mediaList: initialMedia,
      maLoaiHinhList: Array.isArray(spot.maLoaiHinhList) ? spot.maLoaiHinhList : [],
      hoatDongList: initialHoatDong,
    });
    setIsCheckInModalOpen(true);

    // Gọi thêm API chi tiết để bổ sung đầy đủ thư viện ảnh (media) và hoạt động mới nhất từ máy chủ
    try {
      const fullDetail = await api.attractions.getById(spot.id);
      if (fullDetail) {
        const fullMedia = Array.isArray(fullDetail.media) && fullDetail.media.length > 0
          ? fullDetail.media.map((m, idx) => ({
              url: m.url,
              type: m.type || 'image',
              thuTu: m.thuTu || idx + 1,
            }))
          : initialMedia;

        setCheckInForm((prev) => ({
          ...prev,
          name: fullDetail.ten || prev.name,
          locationId: fullDetail.maDiaDiem || prev.locationId,
          desc: fullDetail.moTa || prev.desc,
          diemNoiBat: fullDetail.diemNoiBat || prev.diemNoiBat,
          diaChi: fullDetail.diaChi || prev.diaChi,
          viDo: fullDetail.viDo !== undefined && fullDetail.viDo !== null ? fullDetail.viDo : prev.viDo,
          kinhDo: fullDetail.kinhDo !== undefined && fullDetail.kinhDo !== null ? fullDetail.kinhDo : prev.kinhDo,
          ticketPrice: fullDetail.giaVe || prev.ticketPrice,
          bestTime: fullDetail.gioMoCua || prev.bestTime,
          image: fullMedia[0]?.url || prev.image,
          mediaList: fullMedia,
          maLoaiHinhList: Array.isArray(fullDetail.maLoaiHinh) && fullDetail.maLoaiHinh.length > 0
            ? fullDetail.maLoaiHinh
            : prev.maLoaiHinhList,
          hoatDongList: Array.isArray(fullDetail.hoatDong)
            ? fullDetail.hoatDong.map((h, idx) => ({
                maHoatDong: h.maHoatDong || h.mahoatdong,
                ten: h.ten || h.name || '',
                icon: h.icon || 'sparkles',
                ghiChu: h.ghiChu || h.ghichu || '',
                thuTu: h.thuTu || h.thutu || idx + 1,
              }))
            : prev.hoatDongList,
        }));
      }
    } catch (err) {
      console.warn('Không thể tải chi tiết điểm check-in:', err);
    }
  };

  // Lưu điểm check-in (tạo mới hoặc cập nhật): kiểm tra hợp lệ, tải từng ảnh mới lên máy chủ rồi gửi dữ liệu
  const handleSaveCheckIn = async (e) => {
    e.preventDefault();
    if (!checkInForm.name || !checkInForm.name.trim()) {
      setGeneralNotice({
        title: 'Thông tin chưa đầy đủ',
        message: 'Vui lòng nhập tên điểm tham quan.'
      });
      return;
    }
    if (!checkInForm.locationId) {
      setGeneralNotice({
        title: 'Thông tin chưa đầy đủ',
        message: 'Vui lòng chọn địa danh trực thuộc cho điểm tham quan.'
      });
      return;
    }

    try {
      setIsSavingCheckIn(true);

      // Xử lý toàn bộ danh sách hình ảnh trong mediaList và tải lên máy chủ những tệp mới chọn từ máy tính
      const mediaItems = Array.isArray(checkInForm.mediaList) && checkInForm.mediaList.length > 0
        ? checkInForm.mediaList
        : (checkInForm.image && !checkInForm.image.startsWith('blob:') ? [{ url: checkInForm.image, type: 'image' }] : []);

      const resolvedMediaList = [];
      for (let i = 0; i < mediaItems.length; i++) {
        const item = mediaItems[i];
        let mediaUrl = item.url;
        // Nếu mục ảnh chứa đối tượng file từ máy tính thì tải lên trước khi lưu đường dẫn
        if (item.file) {
          const uploadRes = await api.admin.uploadLocationImage(item.file);
          const uploadedUrl = uploadRes?.url || uploadRes?.data?.url;
          if (uploadedUrl) {
            mediaUrl = uploadedUrl;
          }
        }
        // Chỉ lưu những đường dẫn hợp lệ, loại bỏ đường dẫn xem trước tạm thời dạng blob:
        if (mediaUrl && !mediaUrl.startsWith('blob:')) {
          resolvedMediaList.push({
            mediaUrl,
            mediaType: item.type || 'image',
            thuTu: resolvedMediaList.length + 1,
          });
        }
      }

      // Trường hợp chưa có ảnh nào trong mediaList nhưng vẫn còn ảnh đại diện hợp lệ thì dùng làm ảnh đầu tiên
      if (resolvedMediaList.length === 0 && checkInForm.image && !checkInForm.image.startsWith('blob:')) {
        resolvedMediaList.push({
          mediaUrl: checkInForm.image,
          mediaType: 'image',
          thuTu: 1,
        });
      }

      const primaryImageUrl = resolvedMediaList[0]?.mediaUrl || (checkInForm.image && !checkInForm.image.startsWith('blob:') ? checkInForm.image : '/images/vinh_ha_long.jpg');
      const locObj = destinations.find((d) => String(d.id) === String(checkInForm.locationId));

      // Chuẩn hóa danh sách hoạt động, đánh lại thứ tự và loại bỏ các dòng trống tên
      const resolvedHoatDongList = (checkInForm.hoatDongList || [])
        .map((h, idx) => ({
          maHoatDong: typeof h === 'object' ? (h.maHoatDong || h.mahoatdong) : undefined,
          ten: typeof h === 'object' ? (h.ten || h.name || '') : h,
          icon: typeof h === 'object' ? (h.icon || 'sparkles') : 'sparkles',
          ghiChu: typeof h === 'object' ? (h.ghiChu || h.ghichu || '') : '',
          thuTu: idx + 1,
        }))
        .filter((h) => Boolean(h.ten && h.ten.trim()));

      const payload = {
        maDiaDiem: checkInForm.locationId,
        ten: checkInForm.name.trim(),
        moTa: checkInForm.desc || '',
        diemNoiBat: checkInForm.diemNoiBat || '',
        diaChi: checkInForm.diaChi || '',
        viDo: checkInForm.viDo ? parseFloat(checkInForm.viDo) : null,
        kinhDo: checkInForm.kinhDo ? parseFloat(checkInForm.kinhDo) : null,
        giaVe: checkInForm.ticketPrice || 'Miễn phí',
        gioMoCua: checkInForm.bestTime || '08:00 – 17:00',
        mediaList: resolvedMediaList,
        maLoaiHinhList: checkInForm.maLoaiHinhList || [],
        hoatDongList: resolvedHoatDongList,
      };

      const matchedCatNames = allCategories
        .filter((c) => (checkInForm.maLoaiHinhList || []).includes(c.maLoaiHinh))
        .map((c) => c.ten);

      if (editingCheckIn) {
        // Cập nhật điểm tham quan hiện có và phản ánh ngay thay đổi lên giao diện
        const updateRes = await api.admin.updateAttraction(editingCheckIn.id, payload);
        const updatedDetail = updateRes?.data;
        const savedMedia = (updatedDetail?.media && updatedDetail.media.length > 0)
          ? updatedDetail.media.map((m, idx) => ({ url: m.url, type: m.type || 'image', thuTu: m.thuTu || idx + 1 }))
          : resolvedMediaList.map(m => ({ url: m.mediaUrl, type: m.mediaType, thuTu: m.thuTu }));
        const finalPrimaryImage = savedMedia[0]?.url || primaryImageUrl;
        const finalHoatDong = (updatedDetail?.hoatDong && updatedDetail.hoatDong.length > 0)
          ? updatedDetail.hoatDong
          : resolvedHoatDongList;

        setCheckInSpots((prev) =>
          prev.map((c) =>
            String(c.id) === String(editingCheckIn.id)
              ? {
                  ...c,
                  name: payload.ten,
                  locationId: payload.maDiaDiem,
                  locationName: locObj ? locObj.name : c.locationName,
                  desc: payload.moTa,
                  diemNoiBat: payload.diemNoiBat,
                  diaChi: payload.diaChi,
                  viDo: payload.viDo,
                  kinhDo: payload.kinhDo,
                  ticketPrice: payload.giaVe,
                  bestTime: payload.gioMoCua,
                  image: finalPrimaryImage,
                  mediaList: savedMedia,
                  maLoaiHinhList: payload.maLoaiHinhList,
                  loaiHinh: matchedCatNames.length > 0 ? matchedCatNames : c.loaiHinh,
                  hoatDongList: finalHoatDong,
                }
              : c
          )
        );
      } else {
        // Tạo điểm tham quan mới và chèn lên đầu danh sách hiển thị
        const res = await api.admin.createAttraction(payload);
        const createdDetail = res?.data;
        const createdId = createdDetail?.maDiemTQ || `TQ${String(checkInSpots.length + 1).padStart(4, '0')}`;
        const savedMedia = (createdDetail?.media && createdDetail.media.length > 0)
          ? createdDetail.media.map((m, idx) => ({ url: m.url, type: m.type || 'image', thuTu: m.thuTu || idx + 1 }))
          : resolvedMediaList.map(m => ({ url: m.mediaUrl, type: m.mediaType, thuTu: m.thuTu }));
        const finalPrimaryImage = savedMedia[0]?.url || primaryImageUrl;
        const finalHoatDong = (createdDetail?.hoatDong && createdDetail.hoatDong.length > 0)
          ? createdDetail.hoatDong
          : resolvedHoatDongList;

        const newSpot = {
          id: createdId,
          name: payload.ten,
          locationId: payload.maDiaDiem,
          locationName: locObj ? locObj.name : destinations[0]?.name || '',
          desc: payload.moTa,
          diemNoiBat: payload.diemNoiBat,
          diaChi: payload.diaChi,
          viDo: payload.viDo,
          kinhDo: payload.kinhDo,
          ticketPrice: payload.giaVe,
          bestTime: payload.gioMoCua,
          image: finalPrimaryImage,
          mediaList: savedMedia,
          maLoaiHinhList: payload.maLoaiHinhList,
          loaiHinh: matchedCatNames,
          hoatDongList: finalHoatDong,
        };
        setCheckInSpots((prev) => [newSpot, ...prev]);
      }
      // Tải lại danh sách hoạt động chung phòng trường hợp quản trị viên vừa thêm hoạt động mới
      if (api.locations?.getActivities) {
        api.locations.getActivities().then((list) => {
          if (Array.isArray(list)) setAllActivities(list);
        }).catch(() => {});
      }
      setIsCheckInModalOpen(false);
    } catch (err) {
      setGeneralNotice({
        title: 'Lỗi khi lưu điểm check-in',
        message: err.message || 'Đã xảy ra lỗi khi lưu thông tin điểm tham quan.'
      });
    } finally {
      setIsSavingCheckIn(false);
    }
  };

  // Mở hộp thoại xác nhận trước khi xóa điểm check-in
  const handleRequestDeleteCheckIn = (spotOrId) => {
    const spot =
      typeof spotOrId === 'object' && spotOrId !== null
        ? spotOrId
        : checkInSpots.find((c) => String(c.id) === String(spotOrId));
    if (spot) {
      setSpotToDelete(spot);
    }
  };

  // Xác nhận xóa điểm check-in khỏi máy chủ và loại bỏ khỏi danh sách hiển thị
  const handleConfirmDeleteCheckIn = async () => {
    if (!spotToDelete) return;
    try {
      setIsDeletingCheckIn(true);
      await api.admin.deleteAttraction(spotToDelete.id);
      setCheckInSpots((prev) => prev.filter((c) => String(c.id) !== String(spotToDelete.id)));
      setSpotToDelete(null);
    } catch (err) {
      setGeneralNotice({
        title: 'Không thể xóa điểm check-in',
        message: err.message || 'Đã xảy ra lỗi khi xóa điểm tham quan khỏi hệ thống.'
      });
    } finally {
      setIsDeletingCheckIn(false);
    }
  };

  // ================= 3. XỬ LÝ KHÁCH SẠN & DỊCH VỤ =================
  // Mở hộp thoại thêm mới khách sạn / resort kèm các giá trị và tiện nghi mặc định
  const handleOpenAddService = () => {
    setEditingService(null);
    setServiceForm({
      name: '',
      locationId: destinations[0]?.id || 'DD0001',
      soSao: 5.0,
      diemNoiBat: '',
      diaChi: '',
      viDo: '',
      kinhDo: '',
      price: 1500000,
      donViTinh: '/đêm',
      affiliateUrl: 'https://www.agoda.com',
      moTa: '',
      image: '/images/vinh_ha_long.jpg',
      mediaList: [],
      maLoaiHinhList: ['LH0004'],
      tienNghiList: [
        { maTienNghi: 'TN0001', ten: 'Hồ bơi vô cực view biển/núi', icon: 'waves', ghiChu: '', thuTu: 1 },
        { maTienNghi: 'TN0002', ten: 'Spa & Trị liệu thảo mộc', icon: 'flower', ghiChu: '', thuTu: 2 },
      ],
    });
    setIsServiceModalOpen(true);
  };

  // Mở hộp thoại chỉnh sửa khách sạn: nạp sẵn dữ liệu từ bảng rồi gọi API lấy chi tiết đầy đủ
  const handleOpenEditService = async (service) => {
    setEditingService(service);
    const initialMedia = (service.image && !service.image.startsWith('blob:'))
      ? [{ url: service.image, type: 'image', thuTu: 1 }]
      : [];

    // Đối chiếu danh sách mã loại hình từ maLoaiHinhList hoặc suy từ tên thẻ tags
    const initialCategories = Array.isArray(service.maLoaiHinhList) && service.maLoaiHinhList.length > 0
      ? service.maLoaiHinhList
      : (Array.isArray(service.tags)
          ? service.tags.map((t) => {
              const found = allCategories.find((c) => c.ten === t || c.maLoaiHinh === t);
              return found ? found.maLoaiHinh : (t && String(t).startsWith('LH') ? t : null);
            }).filter(Boolean)
          : ['LH0004']);

    // Chuẩn hóa danh sách tiện nghi hiện có sang cấu trúc đối tượng đầy đủ để biểu mẫu hiển thị
    const initialAmenities = Array.isArray(service.tienNghiList) && service.tienNghiList.length > 0
      ? service.tienNghiList.map((tn, idx) => {
          if (typeof tn === 'object' && tn !== null) {
            return {
              maTienNghi: tn.maTienNghi || tn.matiennghi,
              ten: tn.ten || '',
              icon: tn.icon || 'sparkles',
              ghiChu: tn.ghiChu || tn.ghichu || '',
              thuTu: tn.thuTu || tn.thutu || idx + 1,
            };
          }
          const found = allAmenities.find((am) => am.ten === tn || am.maTienNghi === tn);
          return {
            maTienNghi: found ? found.maTienNghi : (String(tn).startsWith('TN') ? tn : null),
            ten: found ? found.ten : tn,
            icon: found?.icon || 'sparkles',
            ghiChu: '',
            thuTu: idx + 1,
          };
        })
      : (Array.isArray(service.coreAmenities)
          ? service.coreAmenities.map((a, idx) => {
              const aName = typeof a === 'string' ? a : a.ten;
              const found = allAmenities.find((am) => am.ten === aName || am.maTienNghi === aName);
              return {
                maTienNghi: found ? found.maTienNghi : (aName && String(aName).startsWith('TN') ? aName : null),
                ten: found ? found.ten : aName,
                icon: (typeof a === 'object' && a.icon) ? a.icon : (found?.icon || 'sparkles'),
                ghiChu: typeof a === 'object' ? (a.ghiChu || a.ghichu || '') : '',
                thuTu: idx + 1,
              };
            })
          : [
              { maTienNghi: 'TN0001', ten: 'Hồ bơi vô cực view biển/núi', icon: 'waves', ghiChu: '', thuTu: 1 },
              { maTienNghi: 'TN0002', ten: 'Spa & Trị liệu thảo mộc', icon: 'flower', ghiChu: '', thuTu: 2 },
            ]);

    setServiceForm({
      id: service.id,
      name: service.name || '',
      locationId: service.locationId || destinations[0]?.id || 'DD0001',
      soSao: service.soSao || 5.0,
      diemNoiBat: service.diemNoiBat || '',
      diaChi: service.diaChi || '',
      viDo: service.viDo !== undefined && service.viDo !== null ? service.viDo : '',
      kinhDo: service.kinhDo !== undefined && service.kinhDo !== null ? service.kinhDo : '',
      price: service.giaThamKhao || (parseInt(String(service.price).replace(/\D/g, ''), 10) || 1500000),
      donViTinh: service.donViTinh || '/đêm',
      affiliateUrl: service.affiliateUrl || service.bookingUrl || 'https://www.agoda.com',
      moTa: service.moTa || '',
      image: service.image || '/images/vinh_ha_long.jpg',
      mediaList: initialMedia,
      maLoaiHinhList: initialCategories,
      tienNghiList: initialAmenities,
    });
    setIsServiceModalOpen(true);

    // Gọi thêm API chi tiết khách sạn để đồng bộ đầy đủ bộ sưu tập ảnh, loại hình và tiện nghi kèm ghi chú
    try {
      const detail = await api.hotels.getById(service.id);
      if (detail) {
        const fullMedia = Array.isArray(detail.media) && detail.media.length > 0
          ? detail.media.map((m, idx) => ({
              url: m.url,
              type: m.type || 'image',
              thuTu: m.thuTu || idx + 1,
            }))
          : initialMedia;

        const detailLoaiHinh = Array.isArray(detail.maLoaiHinh) && detail.maLoaiHinh.length > 0
          ? detail.maLoaiHinh
          : (Array.isArray(detail.loaiHinh)
              ? detail.loaiHinh.map((name) => {
                  const found = allCategories.find((c) => c.ten === name || c.maLoaiHinh === name);
                  return found ? found.maLoaiHinh : (name && String(name).startsWith('LH') ? name : null);
                }).filter(Boolean)
              : initialCategories);

        const detailTienNghi = Array.isArray(detail.tienNghi) && detail.tienNghi.length > 0
          ? detail.tienNghi.map((tn, idx) => ({
              maTienNghi: tn.maTienNghi || tn.matiennghi,
              ten: tn.ten || '',
              icon: tn.icon || 'sparkles',
              ghiChu: tn.ghiChu || tn.ghichu || '',
              thuTu: tn.thuTu || tn.thutu || idx + 1,
            }))
          : initialAmenities;

        setServiceForm((prev) => ({
          ...prev,
          name: detail.ten || prev.name,
          locationId: detail.maDiaDiem || prev.locationId,
          soSao: detail.soSao || prev.soSao,
          diemNoiBat: detail.diemNoiBat || prev.diemNoiBat,
          diaChi: detail.diaChi || prev.diaChi,
          viDo: detail.viDo !== undefined && detail.viDo !== null ? detail.viDo : prev.viDo,
          kinhDo: detail.kinhDo !== undefined && detail.kinhDo !== null ? detail.kinhDo : prev.kinhDo,
          price: detail.giaThamKhao || prev.price,
          donViTinh: detail.donViTinh || prev.donViTinh,
          affiliateUrl: detail.bookingUrl || prev.affiliateUrl,
          moTa: detail.moTa || prev.moTa,
          image: fullMedia[0]?.url || prev.image,
          mediaList: fullMedia,
          maLoaiHinhList: detailLoaiHinh.length > 0 ? detailLoaiHinh : prev.maLoaiHinhList,
          tienNghiList: detailTienNghi.length > 0 ? detailTienNghi : prev.tienNghiList,
        }));
      }
    } catch (err) {
      console.warn('Không thể tải chi tiết khách sạn:', err);
    }
  };

  // Lưu thông tin khách sạn / resort (tạo mới hoặc cập nhật), bao gồm tải ảnh và chuẩn hóa tiện nghi
  const handleSaveService = async (e) => {
    e.preventDefault();
    if (!serviceForm.name || !serviceForm.name.trim()) {
      setGeneralNotice({
        title: 'Thông tin chưa đầy đủ',
        message: 'Vui lòng nhập tên khách sạn / resort.',
      });
      return;
    }
    if (!serviceForm.locationId) {
      setGeneralNotice({
        title: 'Thông tin chưa đầy đủ',
        message: 'Vui lòng chọn địa danh trực thuộc cho khách sạn.',
      });
      return;
    }

    try {
      setIsSavingService(true);

      // Duyệt qua toàn bộ danh sách ảnh, tải lên máy chủ những tệp mới chọn từ máy tính
      const mediaItems = Array.isArray(serviceForm.mediaList) && serviceForm.mediaList.length > 0
        ? serviceForm.mediaList
        : (serviceForm.image && !serviceForm.image.startsWith('blob:') ? [{ url: serviceForm.image, type: 'image' }] : []);

      const resolvedMediaList = [];
      for (let i = 0; i < mediaItems.length; i++) {
        const item = mediaItems[i];
        let mediaUrl = item.url;
        if (item.file) {
          const uploadRes = await api.admin.uploadLocationImage(item.file);
          const uploadedUrl = uploadRes?.url || uploadRes?.data?.url;
          if (uploadedUrl) {
            mediaUrl = uploadedUrl;
          }
        }
        // Bỏ qua các URL tạm dạng blob: trước khi gửi lên máy chủ
        if (mediaUrl && !mediaUrl.startsWith('blob:')) {
          resolvedMediaList.push({
            mediaUrl,
            mediaType: item.type || 'image',
            thuTu: resolvedMediaList.length + 1,
          });
        }
      }

      if (resolvedMediaList.length === 0 && serviceForm.image && !serviceForm.image.startsWith('blob:')) {
        resolvedMediaList.push({
          mediaUrl: serviceForm.image,
          mediaType: 'image',
          thuTu: 1,
        });
      }

      const primaryImageUrl = resolvedMediaList[0]?.mediaUrl || (serviceForm.image && !serviceForm.image.startsWith('blob:') ? serviceForm.image : '/images/vinh_ha_long.jpg');
      const locObj = destinations.find((d) => String(d.id) === String(serviceForm.locationId));

      // Tách lấy giá trị số nguyên từ trường giá (xử lý cả trường hợp người dùng nhập chuỗi có dấu chấm/chữ)
      const numericPrice = typeof serviceForm.price === 'number'
        ? serviceForm.price
        : (parseInt(String(serviceForm.price).replace(/\D/g, ''), 10) || 1500000);

      // Chuẩn hóa danh sách mã loại hình về đúng định dạng mã 'LH...'
      const cleanMaLoaiHinhList = (serviceForm.maLoaiHinhList || []).map((lh) => {
        const raw = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.id) : lh;
        if (typeof raw === 'string' && !raw.startsWith('LH')) {
          const found = allCategories.find((c) => c.ten === raw || c.maLoaiHinh === raw);
          return found ? found.maLoaiHinh : null;
        }
        return raw;
      }).filter(Boolean);

      // Chuẩn hóa danh sách tiện nghi kèm mã (nếu đã có trong danh mục), tên, biểu tượng, ghi chú và thứ tự
      const cleanTienNghiList = (serviceForm.tienNghiList || []).map((tn, idx) => {
        const ten = typeof tn === 'object' && tn !== null ? (tn.ten || tn.name || '') : tn;
        const maTn = typeof tn === 'object' && tn !== null ? (tn.maTienNghi || tn.id || null) : (String(tn).startsWith('TN') ? tn : null);
        const ghiChu = typeof tn === 'object' && tn !== null ? (tn.ghiChu || tn.ghichu || '') : '';
        const thuTu = typeof tn === 'object' && tn !== null ? (tn.thuTu || idx + 1) : idx + 1;
        const icon = typeof tn === 'object' && tn !== null ? (tn.icon || 'sparkles') : 'sparkles';

        if (maTn && String(maTn).startsWith('TN')) {
          return { maTienNghi: maTn, ten, ghiChu, thuTu, icon };
        }
        if (ten) {
          const found = allAmenities.find((a) => a.ten === ten || a.maTienNghi === ten);
          return {
            maTienNghi: found ? found.maTienNghi : null,
            ten: found ? found.ten : ten,
            ghiChu,
            thuTu,
            icon: icon || (found ? found.icon : 'sparkles'),
          };
        }
        return null;
      }).filter(Boolean);

      const payload = {
        maDiaDiem: serviceForm.locationId,
        ten: serviceForm.name.trim(),
        soSao: parseFloat(serviceForm.soSao) || 5.0,
        moTa: serviceForm.moTa || '',
        viDo: serviceForm.viDo ? parseFloat(serviceForm.viDo) : null,
        kinhDo: serviceForm.kinhDo ? parseFloat(serviceForm.kinhDo) : null,
        diaChi: serviceForm.diaChi || '',
        giaThamKhao: numericPrice,
        diemNoiBat: serviceForm.diemNoiBat || '',
        donViTinh: serviceForm.donViTinh || '/đêm',
        bookingUrl: serviceForm.affiliateUrl || 'https://www.agoda.com',
        maLoaiHinhList: cleanMaLoaiHinhList,
        tienNghiList: cleanTienNghiList,
        mediaList: resolvedMediaList,
      };

      const matchedCatNames = allCategories
        .filter((c) => cleanMaLoaiHinhList.includes(c.maLoaiHinh))
        .map((c) => c.ten);

      const matchedAmenNames = cleanTienNghiList
        .map((t) => t.ten)
        .filter(Boolean);

      if (editingService) {
        // Cập nhật khách sạn hiện có và đồng bộ lại bản ghi trong state danh sách
        const updateRes = await api.admin.updateHotel(editingService.id, payload);
        const updatedDetail = updateRes?.data;
        const savedMedia = (updatedDetail?.media && updatedDetail.media.length > 0)
          ? updatedDetail.media.map((m, idx) => ({ url: m.url, type: m.type || 'image', thuTu: m.thuTu || idx + 1 }))
          : resolvedMediaList.map(m => ({ url: m.mediaUrl, type: m.mediaType, thuTu: m.thuTu }));
        const finalPrimaryImage = savedMedia[0]?.url || primaryImageUrl;

        setServices((prev) =>
          prev.map((s) =>
            String(s.id) === String(editingService.id)
              ? {
                  ...s,
                  name: payload.ten,
                  locationId: payload.maDiaDiem,
                  locationName: locObj ? locObj.name : s.locationName,
                  soSao: payload.soSao,
                  rating: payload.soSao,
                  moTa: payload.moTa,
                  viDo: payload.viDo,
                  kinhDo: payload.kinhDo,
                  diaChi: payload.diaChi,
                  giaThamKhao: payload.giaThamKhao,
                  price: new Intl.NumberFormat('vi-VN').format(payload.giaThamKhao) + 'đ',
                  donViTinh: payload.donViTinh,
                  diemNoiBat: payload.diemNoiBat,
                  affiliateUrl: payload.bookingUrl,
                  image: finalPrimaryImage,
                  mediaList: savedMedia,
                  maLoaiHinhList: cleanMaLoaiHinhList,
                  tags: matchedCatNames.length > 0 ? matchedCatNames : s.tags,
                  tienNghiList: cleanTienNghiList,
                  coreAmenities: matchedAmenNames.length > 0 ? matchedAmenNames : s.coreAmenities,
                }
              : s
          )
        );
      } else {
        // Tạo mới khách sạn và thêm lên đầu danh sách dịch vụ đang hiển thị
        const res = await api.admin.createHotel(payload);
        const createdDetail = res?.data;
        const createdId = createdDetail?.maKhachSan || `KS${String(services.length + 1).padStart(4, '0')}`;
        const savedMedia = (createdDetail?.media && createdDetail.media.length > 0)
          ? createdDetail.media.map((m, idx) => ({ url: m.url, type: m.type || 'image', thuTu: m.thuTu || idx + 1 }))
          : resolvedMediaList.map(m => ({ url: m.mediaUrl, type: m.mediaType, thuTu: m.thuTu }));
        const finalPrimaryImage = savedMedia[0]?.url || primaryImageUrl;

        const newHot = {
          id: createdId,
          name: payload.ten,
          locationId: payload.maDiaDiem,
          locationName: locObj ? locObj.name : (destinations[0]?.name || ''),
          soSao: payload.soSao,
          rating: payload.soSao,
          soDanhGia: 0,
          moTa: payload.moTa,
          viDo: payload.viDo,
          kinhDo: payload.kinhDo,
          diaChi: payload.diaChi,
          giaThamKhao: payload.giaThamKhao,
          price: new Intl.NumberFormat('vi-VN').format(payload.giaThamKhao) + 'đ',
          donViTinh: payload.donViTinh,
          diemNoiBat: payload.diemNoiBat,
          affiliateUrl: payload.bookingUrl,
          image: finalPrimaryImage,
          mediaList: savedMedia,
          maLoaiHinhList: cleanMaLoaiHinhList,
          tags: matchedCatNames.length > 0 ? matchedCatNames : ['Nghỉ dưỡng'],
          tienNghiList: cleanTienNghiList,
          coreAmenities: matchedAmenNames.length > 0 ? matchedAmenNames : ['Hồ bơi vô cực view biển/núi'],
          status: 'Active',
        };
        setServices((prev) => [newHot, ...prev]);
      }
      // Làm mới danh mục tiện nghi phòng trường hợp vừa tạo thêm tiện nghi tùy chỉnh mới
      if (api.locations?.getAmenities) {
        api.locations.getAmenities().then((list) => {
          if (Array.isArray(list)) {
            setAllAmenities(
              list.filter((a) => !a.ten?.toLowerCase().includes('gym') && !a.ten?.toLowerCase().includes('fitness'))
            );
          }
        }).catch(() => {});
      }
      setIsServiceModalOpen(false);
    } catch (err) {
      setGeneralNotice({
        title: 'Lỗi khi lưu thông tin khách sạn',
        message: err.message || 'Không thể lưu thông tin khách sạn vào hệ thống.',
      });
    } finally {
      setIsSavingService(false);
    }
  };

  // Mở hộp thoại xác nhận trước khi xóa khách sạn / dịch vụ
  const handleDeleteService = (id) => {
    const target = services.find(s => String(s.id) === String(id));
    if (target) {
      setServiceToDelete(target);
    }
  };

  // Xác nhận xóa khách sạn trên máy chủ và gỡ khỏi danh sách
  const handleConfirmDeleteService = async () => {
    if (!serviceToDelete) return;
    try {
      setIsDeletingService(true);
      await api.admin.deleteHotel(serviceToDelete.id);
      setServices(prev => prev.filter(s => String(s.id) !== String(serviceToDelete.id)));
      setServiceToDelete(null);
    } catch (err) {
      setGeneralNotice({
        title: 'Không thể xóa khách sạn / dịch vụ',
        message: err.message || 'Đã xảy ra lỗi khi xóa khách sạn khỏi hệ thống.'
      });
    } finally {
      setIsDeletingService(false);
    }
  };

  // ================= 4. XỬ LÝ BÌNH LUẬN & ĐÁNH GIÁ =================
  // Chuyển đổi nhanh trạng thái kiểm duyệt của đánh giá giữa Đã duyệt (Approved) và Bị gắn cờ (Flagged)
  const handleToggleReviewStatus = async (reviewId) => {
    const rev = reviews.find(r => String(r.id) === String(reviewId));
    if (!rev) return;
    const nextStatus = rev.status === 'Approved' ? 'Flagged' : 'Approved';
    try {
      await api.admin.updateReviewStatus(rev.targetType || 'hotel', reviewId, nextStatus);
      setReviews(prev => prev.map(r => String(r.id) === String(reviewId) ? { ...r, status: nextStatus } : r));
    } catch (err) {
      setGeneralNotice({
        title: 'Lỗi khi cập nhật kiểm duyệt',
        message: err.message || 'Không thể thay đổi trạng thái kiểm duyệt của đánh giá này.'
      });
    }
  };

  // Mở hộp thoại xác nhận trước khi xóa vĩnh viễn đánh giá của người dùng
  const handleDeleteReview = (reviewId) => {
    const rev = reviews.find(r => String(r.id) === String(reviewId));
    if (rev) {
      setReviewToDelete(rev);
    }
  };

  // Xác nhận xóa đánh giá khỏi cơ sở dữ liệu và cập nhật danh sách
  const handleConfirmDeleteReview = async () => {
    if (!reviewToDelete) return;
    try {
      setIsDeletingReview(true);
      await api.admin.deleteReview(reviewToDelete.targetType || 'hotel', reviewToDelete.id);
      setReviews(prev => prev.filter(r => String(r.id) !== String(reviewToDelete.id)));
      setReviewToDelete(null);
    } catch (err) {
      setGeneralNotice({
        title: 'Không thể xóa đánh giá',
        message: err.message || 'Đã xảy ra lỗi khi xóa đánh giá của người dùng.'
      });
    } finally {
      setIsDeletingReview(false);
    }
  };

  // ================= 5. XỬ LÝ NGƯỜI DÙNG & KHÓA TÀI KHOẢN =================
  // Kiểm tra quyền trước khi khóa/mở khóa tài khoản: chặn thao tác khóa đối với tài khoản quản trị viên (Admin)
  const handleToggleUserBan = (userIdOrUser) => {
    const targetUser = typeof userIdOrUser === 'object' && userIdOrUser !== null
      ? userIdOrUser
      : users.find(u => String(u.id) === String(userIdOrUser));
    if (!targetUser) return;

    if (targetUser.role === 'Admin') {
      setAdminProtectedNotice(true);
      return;
    }

    setUserToToggle(targetUser);
  };

  // Xác nhận đổi trạng thái hoạt động của tài khoản thành viên giữa Active (hoạt động) và Banned (bị khóa)
  const handleConfirmToggleUserBan = async () => {
    if (!userToToggle) return;
    try {
      setIsTogglingUser(true);
      const nextStatus = userToToggle.status === 'Active' ? 'Banned' : 'Active';
      await api.admin.updateUserStatus(userToToggle.id, nextStatus);
      setUsers(prev => prev.map(u => String(u.id) === String(userToToggle.id) ? { ...u, status: nextStatus } : u));
      setUserToToggle(null);
    } catch (err) {
      setGeneralNotice({
        title: 'Cập nhật trạng thái người dùng thất bại',
        message: err.message || 'Không thể thay đổi trạng thái hoạt động của tài khoản này.'
      });
    } finally {
      setIsTogglingUser(false);
    }
  };

  // Tính toán các chỉ số tổng hợp hiển thị trên thanh bên và dải thẻ thống kê phía trên
  const flaggedReviewsCount = stats?.flaggedReviewsCount !== undefined
    ? stats.flaggedReviewsCount
    : reviews.filter(r => r.status === 'Flagged').length;

  const bannedUsersCount = users.filter(u => u.status === 'Banned').length;
  const reviewsAverageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '5.0';

  return (
    <div className="h-screen w-full bg-slate-50 text-slate-800 flex font-sans overflow-hidden">
      {/* 1. Thanh điều hướng bên trái (cố định theo chiều cao màn hình) */}
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setSearchQuery={setSearchQuery}
        isSidebarCollapsed={isSidebarCollapsed}
        setIsSidebarCollapsed={setIsSidebarCollapsed}
        destinationsCount={destinations.length}
        checkInsCount={checkInSpots.length}
        servicesCount={services.length}
        reviewsCount={reviews.length}
        usersCount={users.length}
        flaggedReviewsCount={flaggedReviewsCount}
      />

      {/* 2. Vùng nội dung chính bên phải (cuộn độc lập so với thanh điều hướng) */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        {/* Thanh tiêu đề trên cùng hiển thị tên mục đang quản lý */}
        <AdminHeader activeTab={activeTab} />

        <main className="p-6 sm:p-8 space-y-6 flex-1 bg-slate-50">
          {/* Dải thẻ chỉ số thống kê tổng quan ở đầu trang */}
          <AdminMetrics
            stats={stats}
            destinationsCount={destinations.length}
            servicesCount={services.length}
            reviewsCount={reviews.length}
            reviewsAverageRating={reviewsAverageRating}
            flaggedReviewsCount={flaggedReviewsCount}
            usersCount={users.length}
            bannedUsersCount={bannedUsersCount}
          />

          {/* Hiển thị màn hình chờ trong khi đang đồng bộ dữ liệu ban đầu từ cơ sở dữ liệu */}
          {isDataLoading ? (
            <div className="flex flex-col items-center justify-center py-24 bg-white rounded-2xl border border-slate-200/90 shadow-xs">
              <Loader2 className="w-9 h-9 text-sky-600 animate-spin mb-3" />
              <p className="text-sm font-semibold text-slate-700">Đang đồng bộ dữ liệu từ Cơ sở dữ liệu...</p>
              <p className="text-xs text-slate-400 mt-1">Đang tải danh mục địa danh, dịch vụ và thành viên</p>
            </div>
          ) : (
            <>
              {/* Tab 1: Quản lý danh sách địa danh (hỗ trợ tìm kiếm theo tên, tỉnh thành, danh hiệu, thể loại hoặc mã) */}
              {activeTab === 'destinations' && (
                <DestinationsTab
                  destinations={destinations.filter(d => {
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (d.name && d.name.toLowerCase().includes(q)) ||
                      (d.province && d.province.toLowerCase().includes(q)) ||
                      (d.danhHieu && d.danhHieu.toLowerCase().includes(q)) ||
                      (d.category && d.category.toLowerCase().includes(q)) ||
                      (Array.isArray(d.categories) && d.categories.some(c => c && c.toLowerCase().includes(q))) ||
                      (d.id && String(d.id).toLowerCase().includes(q))
                    );
                  })}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  onOpenAdd={handleOpenAddDest}
                  onOpenEdit={handleOpenEditDest}
                  onDelete={handleDeleteDestination}
                />
              )}

              {/* Tab 2: Quản lý các điểm check-in / tham quan con trực thuộc địa danh */}
              {activeTab === 'checkins' && (
                <CheckInSpotsTab
                  checkInSpots={checkInSpots.filter(c =>
                    (c.name && c.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
                    (c.locationName && c.locationName.toLowerCase().includes(searchQuery.toLowerCase())) ||
                    (c.desc && c.desc.toLowerCase().includes(searchQuery.toLowerCase())) ||
                    (c.diemNoiBat && c.diemNoiBat.toLowerCase().includes(searchQuery.toLowerCase()))
                  )}
                  destinations={destinations}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  onOpenAdd={handleOpenAddCheckIn}
                  onOpenEdit={handleOpenEditCheckIn}
                  onDelete={handleRequestDeleteCheckIn}
                />
              )}

              {/* Tab 3: Quản lý danh sách khách sạn và dịch vụ lưu trú */}
              {activeTab === 'services' && (
                <ServicesTab
                  services={services}
                  destinations={destinations}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  onOpenAdd={handleOpenAddService}
                  onOpenEdit={handleOpenEditService}
                  onDelete={handleDeleteService}
                />
              )}

              {/* Tab 4: Kiểm duyệt bình luận và đánh giá từ người dùng */}
              {activeTab === 'reviews' && (
                <ReviewsTab
                  reviews={reviews}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  onToggleReviewStatus={handleToggleReviewStatus}
                  onDeleteReview={handleDeleteReview}
                />
              )}

              {/* Tab 5: Quản lý danh sách tài khoản thành viên và thao tác khóa / mở khóa */}
              {activeTab === 'users' && (
                <UsersTab
                  users={users.filter(u =>
                    u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    u.email.toLowerCase().includes(searchQuery.toLowerCase())
                  )}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  onToggleUserBan={handleToggleUserBan}
                />
              )}

              {/* Tab 6: Biểu đồ và báo cáo thống kê mô hình nhận diện AI ResNet50 */}
              {activeTab === 'analytics' && <AnalyticsTab stats={stats} />}
            </>
          )}
        </main>
      </div>

      {/* Các hộp thoại biểu mẫu thêm mới / chỉnh sửa dữ liệu */}
      <DestinationModal
        isOpen={isDestModalOpen}
        onClose={() => setIsDestModalOpen(false)}
        editingDestination={editingDestination}
        destForm={destForm}
        setDestForm={setDestForm}
        onSave={handleSaveDestination}
        availableCategories={allCategories}
        isSaving={isSavingDest}
      />

      <CheckInSpotModal
        isOpen={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
        editingCheckIn={editingCheckIn}
        checkInForm={checkInForm}
        setCheckInForm={setCheckInForm}
        destinations={destinations}
        onSave={handleSaveCheckIn}
        availableCategories={allCategories}
        availableActivities={allActivities}
        isSaving={isSavingCheckIn}
      />

      <ServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        editingService={editingService}
        serviceForm={serviceForm}
        setServiceForm={setServiceForm}
        destinations={destinations}
        availableCategories={allCategories}
        availableAmenities={allAmenities}
        onSave={handleSaveService}
        isSaving={isSavingService}
      />

      {/* Hộp thoại xác nhận xóa điểm check-in */}
      {spotToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              Xác nhận xóa điểm check-in
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              Bạn có chắc chắn muốn xóa điểm tham quan <span className="font-semibold text-slate-800">"{spotToDelete.name}"</span> ({spotToDelete.id})? Toàn bộ hình ảnh, liên kết danh mục và đánh giá liên quan sẽ bị xóa.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setSpotToDelete(null)}
                disabled={isDeletingCheckIn}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCheckIn}
                disabled={isDeletingCheckIn}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm shadow-md shadow-rose-200 transition-all flex items-center gap-2"
              >
                {isDeletingCheckIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Hộp thoại bảo vệ 10 địa danh gốc gắn với mô hình AI ResNet50 */}
      {aiProtectedDest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            {/* Biểu tượng cảnh báo bảo vệ */}
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center mx-auto mb-4 shadow-sm">
              <ShieldAlert className="w-7 h-7 text-amber-600" />
            </div>

            {/* Nhãn trạng thái và tiêu đề hộp thoại */}
            <div className="text-center mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs font-bold border border-sky-200/60 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                <span>Mô hình AI ResNet50 Bảo Vệ</span>
              </span>
              <h3 className="text-xl font-bold text-slate-900">
                Không thể xóa địa danh gốc
              </h3>
            </div>

            {/* Thẻ tóm tắt thông tin địa danh đang được bảo vệ */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 mb-4 flex items-center gap-3.5">
              {aiProtectedDest.image && (
                <img
                  src={aiProtectedDest.image}
                  alt={aiProtectedDest.name}
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/images/vinh_ha_long.jpg';
                  }}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-sky-700 bg-sky-100/70 px-2 py-0.5 rounded-md">
                    #{aiProtectedDest.id}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    {aiProtectedDest.province || 'Việt Nam'}
                  </span>
                </div>
                <h4 className="font-bold text-slate-800 text-base mt-0.5 truncate">
                  {aiProtectedDest.name}
                </h4>
              </div>
            </div>

            {/* Nội dung giải thích lý do không cho phép xóa */}
            <div className="space-y-2 text-sm text-slate-600 leading-relaxed mb-6 bg-amber-50/50 p-4 rounded-2xl border border-amber-100/80">
              <p>
                Địa danh <span className="font-semibold text-slate-900">"{aiProtectedDest.name}"</span> thuộc danh mục <span className="font-semibold text-slate-900">10 điểm đến gốc cốt lõi</span> gắn liền trực tiếp với bộ trọng số mô hình thị giác máy tính AI ResNet50.
              </p>
              <p className="text-xs text-slate-500">
                Để bảo đảm tính năng nhận diện hình ảnh hoạt động chính xác, hệ thống chỉ cho phép cập nhật thông tin mô tả, tọa độ và hình ảnh, không thể xóa địa danh này.
              </p>
            </div>

            {/* Nhóm nút thao tác: đóng hoặc chuyển sang chế độ chỉnh sửa */}
            <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end">
              <button
                type="button"
                onClick={() => setAiProtectedDest(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium text-sm transition-all text-center"
              >
                Đã hiểu
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = aiProtectedDest;
                  setAiProtectedDest(null);
                  handleOpenEditDest(target);
                }}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm shadow-md shadow-sky-200 transition-all flex items-center justify-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                <span>Chỉnh sửa địa danh này</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Hộp thoại xác nhận xóa địa danh mở rộng */}
      {destToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              Xác nhận xóa địa danh
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              Bạn có chắc chắn muốn xóa địa danh <span className="font-semibold text-slate-800">"{destToDelete.name}"</span> (#{destToDelete.id})? Toàn bộ dữ liệu điểm check-in và khách sạn liên quan cũng sẽ bị ảnh hưởng.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setDestToDelete(null)}
                disabled={isDeletingDest}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteDestination}
                disabled={isDeletingDest}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm shadow-md shadow-rose-200 transition-all flex items-center gap-2"
              >
                {isDeletingDest ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Hộp thoại xác nhận xóa khách sạn / dịch vụ */}
      {serviceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              Xác nhận xóa khách sạn
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              Bạn có chắc chắn muốn xóa khách sạn <span className="font-semibold text-slate-800">"{serviceToDelete.name}"</span> (#{serviceToDelete.id}) khỏi danh mục hệ thống?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setServiceToDelete(null)}
                disabled={isDeletingService}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteService}
                disabled={isDeletingService}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm shadow-md shadow-rose-200 transition-all flex items-center gap-2"
              >
                {isDeletingService ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Hộp thoại xác nhận xóa vĩnh viễn đánh giá, bình luận */}
      {reviewToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              Xác nhận xóa đánh giá, bình luận
            </h3>
            <p className="text-sm text-slate-500 text-center mb-4 leading-relaxed">
              Bạn có chắc chắn muốn xóa vĩnh viễn đánh giá, bình luận của người dùng <span className="font-semibold text-slate-800">"{reviewToDelete.userName}"</span>?
            </p>
            {reviewToDelete.comment && (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 italic line-clamp-3 mb-6">
                "{reviewToDelete.comment}"
              </div>
            )}
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setReviewToDelete(null)}
                disabled={isDeletingReview}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteReview}
                disabled={isDeletingReview}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm shadow-md shadow-rose-200 transition-all flex items-center gap-2"
              >
                {isDeletingReview ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Hộp thoại xác nhận khóa hoặc mở khóa tài khoản thành viên */}
      {userToToggle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
              userToToggle.status === 'Active'
                ? 'bg-rose-100 text-rose-600'
                : 'bg-emerald-100 text-emerald-600'
            }`}>
              {userToToggle.status === 'Active' ? <Lock className="w-6 h-6" /> : <Unlock className="w-6 h-6" />}
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              {userToToggle.status === 'Active' ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa tài khoản'}
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              {userToToggle.status === 'Active' ? (
                <>
                  Bạn có chắc chắn muốn khóa tài khoản thành viên <span className="font-semibold text-slate-800">"{userToToggle.name}"</span> ({userToToggle.email})? Người dùng này sẽ không thể đăng nhập vào hệ thống.
                </>
              ) : (
                <>
                  Bạn có chắc chắn muốn mở khóa cho tài khoản thành viên <span className="font-semibold text-slate-800">"{userToToggle.name}"</span> ({userToToggle.email})? Người dùng sẽ có thể đăng nhập bình thường.
                </>
              )}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setUserToToggle(null)}
                disabled={isTogglingUser}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-all"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmToggleUserBan}
                disabled={isTogglingUser}
                className={`px-5 py-2.5 rounded-xl text-white font-medium text-sm shadow-md transition-all flex items-center gap-2 ${
                  userToToggle.status === 'Active'
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200'
                }`}
              >
                {isTogglingUser ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : (
                  <span>{userToToggle.status === 'Active' ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Hộp thoại cảnh báo bảo vệ tài khoản quản trị viên (Admin) */}
      {adminProtectedNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              Tài khoản Quản trị viên được bảo vệ
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              Không thể thực hiện thao tác khóa tài khoản đối với Quản trị viên khác (Admin) để đảm bảo quyền quản trị hệ thống không bị gián đoạn.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAdminProtectedNotice(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-medium text-sm transition-all"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Hộp thoại thông báo lỗi hoặc cảnh báo chung của hệ thống */}
      {generalNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 text-center mb-2">
              {generalNotice.title || 'Thông báo hệ thống'}
            </h3>
            <p className="text-sm text-slate-500 text-center mb-6 leading-relaxed">
              {generalNotice.message}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setGeneralNotice(null)}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm transition-all"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Admin;
