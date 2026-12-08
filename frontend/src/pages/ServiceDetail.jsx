// Trang chi tiết dịch vụ (khách sạn hoặc điểm tham quan/check-in): hiển thị bộ ảnh, thông tin, gợi ý lân cận và đánh giá
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { Building } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useHotelCompare } from '../context/HotelCompareContext';
import Footer from '../components/Footer';

// Các component con chia nhỏ theo từng khu vực của trang chi tiết dịch vụ
import ServiceHeader from '../components/service/ServiceHeader';
import ServiceGallery from '../components/service/ServiceGallery';
import ServiceInfo from '../components/service/ServiceInfo';
import ServiceNearby from '../components/service/ServiceNearby';
import ServiceReviews from '../components/service/ServiceReviews';
import ServiceSidebar from '../components/service/ServiceSidebar';
import ServiceContactModal from '../components/service/ServiceContactModal';

const ServiceDetail = () => {
  // Lấy loại dịch vụ (hotel/attraction/spot) và mã định danh từ tham số URL
  const { type, id } = useParams();
  const locationState = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { isCompared, toggleCompare } = useHotelCompare();

  // Xác định loại dịch vụ đang xem để gọi đúng API và hiển thị giao diện tương ứng
  const isHotel = type === 'hotel';
  const isAttraction = type === 'attraction' || type === 'spot';

  // Trạng thái dữ liệu chi tiết dịch vụ, tải trang, lỗi và trạng thái yêu thích
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  // Trạng thái biểu mẫu gửi và phản hồi đánh giá của người dùng
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');
  const [reviewWarningMsg, setReviewWarningMsg] = useState('');
  const [reviewErrorMsg, setReviewErrorMsg] = useState('');

  // Trạng thái đóng/mở hộp thoại liên hệ tư vấn
  const [showContactModal, setShowContactModal] = useState(false);

  // Gọi API lấy thông tin chi tiết khách sạn hoặc điểm tham quan theo id hiện tại
  const fetchServiceDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      let result = null;
      if (isHotel) {
        result = await api.hotels.getById(id);
      } else {
        result = await api.attractions.getById(id);
      }

      setData(result);
      setIsFavorited(Boolean(result.isFavorited));
    } catch (err) {
      console.error('Loi khi tai thong tin dich vu:', err.message);
      setError(err.message || 'Khong the tai thong tin dich vu');
    } finally {
      setLoading(false);
    }
  }, [id, isHotel]);

  // Cuộn lên đầu trang và tải lại dữ liệu mỗi khi chuyển sang dịch vụ khác
  useEffect(() => {
    window.scrollTo(0, 0);
    fetchServiceDetail();
  }, [fetchServiceDetail]);

  // Thêm hoặc bỏ dịch vụ khỏi danh sách yêu thích (yêu cầu đăng nhập)
  const handleToggleWishlist = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: locationState.pathname } });
      return;
    }
    if (!data) return;

    try {
      setWishlistLoading(true);
      // Gửi mã khóa chính tương ứng với khách sạn hoặc điểm tham quan
      const payload = isHotel
        ? { maKhachSan: data.maKhachSan }
        : { maDiemTQ: data.maDiemTQ };
      const res = await api.wishlist.toggle(payload);
      setIsFavorited(Boolean(res.isFavorited));
    } catch (err) {
      console.error('Loi toggle wishlist dich vu:', err.message);
    } finally {
      setWishlistLoading(false);
    }
  };

  // Mở liên kết đặt phòng đối tác hoặc chuyển sang tìm kiếm Google nếu chưa có đường dẫn hợp lệ
  const handleAffiliateBooking = () => {
    if (data?.bookingUrl && data.bookingUrl !== '#' && data.bookingUrl.startsWith('http')) {
      window.open(data.bookingUrl, '_blank', 'noopener,noreferrer');
    } else {
      const partnerSearch = `https://www.google.com/search?q=${encodeURIComponent(
        `${data.ten} ${data.diaChi || ''} đặt phòng`
      )}`;
      window.open(partnerSearch, '_blank', 'noopener,noreferrer');
    }
  };

  // Mở chỉ đường Google Maps: ưu tiên tìm theo tên kèm tỉnh/địa điểm, dự phòng bằng tọa độ vĩ độ/kinh độ
  const handleDirections = () => {
    const name = (data?.ten || '').trim();
    const region = (data?.tinhThanh || data?.tenDiaDiem || '').trim();
    if (name) {
      const placeQuery =
        region && !name.toLowerCase().includes(region.toLowerCase())
          ? `${name}, ${region}`
          : name;
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    // Kiểm tra và chuyển đổi tọa độ hợp lệ nếu không có tên dịch vụ
    const lat = (data?.viDo !== undefined && data?.viDo !== null && !isNaN(Number(data.viDo)))
      ? parseFloat(data.viDo)
      : null;
    const lng = (data?.kinhDo !== undefined && data?.kinhDo !== null && !isNaN(Number(data.kinhDo)))
      ? parseFloat(data.kinhDo)
      : null;

    if (lat !== null && lng !== null) {
      window.open(
        `https://www.google.com/maps?q=${lat},${lng}&hl=vi`,
        '_blank',
        'noopener,noreferrer'
      );
    }
  };

  // Xử lý gửi đánh giá mới cho khách sạn hoặc điểm tham quan
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: locationState.pathname } });
      return;
    }

    if (!reviewComment.trim()) {
      setReviewErrorMsg('Vui lòng nhập nội dung nhận xét của bạn.');
      return;
    }

    try {
      setSubmittingReview(true);
      setReviewErrorMsg('');
      setReviewSuccessMsg('');
      setReviewWarningMsg('');

      let res = null;
      if (isHotel) {
        res = await api.hotels.addReview(data.maKhachSan, {
          danhGia: reviewRating,
          binhLuan: reviewComment.trim(),
        });
      } else {
        res = await api.attractions.addReview(data.maDiemTQ, {
          danhGia: reviewRating,
          binhLuan: reviewComment.trim(),
        });
      }

      // Kiểm tra kết quả kiểm duyệt tự động từ backend để hiển thị thông báo phù hợp
      if (res?.moderation?.flagged) {
        const reasonSuffix = res.moderation.reason ? ` (${res.moderation.reason})` : '';
        setReviewWarningMsg(
          `Đánh giá của bạn đã được ghi nhận nhưng tạm ẩn để chờ Quản trị viên kiểm duyệt${reasonSuffix}.`
        );
      } else {
        setReviewSuccessMsg('Cảm ơn bạn! Đánh giá đã được gửi thành công.');
      }
      setReviewComment('');
      setReviewRating(5);

      // Tải lại chi tiết dịch vụ để cập nhật danh sách bình luận và điểm trung bình mới
      await fetchServiceDetail();
    } catch (err) {
      setReviewErrorMsg(err.message || 'Không thể gửi đánh giá. Vui lòng thử lại sau.');
    } finally {
      setSubmittingReview(false);
    }
  };

  // Xử lý cập nhật đánh giá đã gửi của người dùng hiện tại
  const handleReviewUpdate = async (danhGia, binhLuan, reviewId = null) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: locationState.pathname } });
      return false;
    }

    if (!binhLuan || !binhLuan.trim()) {
      setReviewErrorMsg('Vui lòng nhập nội dung nhận xét của bạn.');
      return false;
    }

    try {
      setSubmittingReview(true);
      setReviewErrorMsg('');
      setReviewSuccessMsg('');
      setReviewWarningMsg('');

      let res = null;
      if (isHotel) {
        res = await api.hotels.updateReview(data.maKhachSan, reviewId, {
          danhGia,
          binhLuan: binhLuan.trim(),
        });
      } else {
        res = await api.attractions.updateReview(data.maDiemTQ, reviewId, {
          danhGia,
          binhLuan: binhLuan.trim(),
        });
      }

      // Nếu bình luận sau khi sửa bị hệ thống AI gắn cờ thì hiển thị cảnh báo chờ duyệt
      if (res?.moderation?.flagged) {
        const reasonSuffix = res.moderation.reason ? ` (${res.moderation.reason})` : '';
        setReviewWarningMsg(
          `Đánh giá sau khi chỉnh sửa đã được tạm ẩn để chờ Quản trị viên kiểm duyệt${reasonSuffix}.`
        );
      } else {
        setReviewSuccessMsg('Cập nhật đánh giá thành công.');
      }
      await fetchServiceDetail();
      return true;
    } catch (err) {
      setReviewErrorMsg(err.message || 'Không thể cập nhật đánh giá. Vui lòng thử lại sau.');
      return false;
    } finally {
      setSubmittingReview(false);
    }
  };

  // Xử lý xóa đánh giá và đồng bộ lại dữ liệu dịch vụ
  const handleReviewDelete = async (reviewId = null) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: locationState.pathname } });
      return false;
    }

    try {
      setSubmittingReview(true);
      setReviewErrorMsg('');
      setReviewSuccessMsg('');

      if (isHotel) {
        await api.hotels.deleteReview(data.maKhachSan, reviewId);
      } else {
        await api.attractions.deleteReview(data.maDiemTQ, reviewId);
      }

      setReviewSuccessMsg('Đã xóa đánh giá thành công.');
      setReviewComment('');
      setReviewRating(5);
      await fetchServiceDetail();
      return true;
    } catch (err) {
      setReviewErrorMsg(err.message || 'Không thể xóa đánh giá. Vui lòng thử lại sau.');
      return false;
    } finally {
      setSubmittingReview(false);
    }
  };

  // Định dạng giá tiền theo chuẩn tiền tệ Việt Nam đồng
  const formatCurrency = (val) => {
    if (!val || isNaN(val)) return 'Liên hệ';
    return new Intl.NumberFormat('vi-VN').format(val) + '₫';
  };

  // Định dạng chuỗi ngày tháng sang dạng dd/mm/yyyy theo chuẩn Việt Nam
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  // Tổng hợp danh sách ảnh hiển thị cho thư viện ảnh (ưu tiên ảnh đại diện và bổ sung đủ 5 ảnh mặc định)
  const getImagesList = () => {
    const list = [];
    if (data?.media && Array.isArray(data.media) && data.media.length > 0) {
      data.media.forEach((m) => {
        if (m.url) list.push(m.url);
      });
    }
    // Đặt ảnh đại diện lên đầu danh sách nếu chưa tồn tại trong media
    if (data?.anhDaiDien && !list.includes(data.anhDaiDien)) {
      list.unshift(data.anhDaiDien);
    }
    if (list.length === 0) {
      list.push('/images/vinh_ha_long.jpg');
    }
    const defaults = [
      '/images/vinh_ha_long.jpg',
      '/images/cau_vang.jpg',
      '/images/hoi_an.jpg',
      '/images/trang_an.jpg',
      '/images/phu_quoc.jpg',
    ];
    // Lấp đầy tối thiểu 5 ảnh để bố cục lưới gallery không bị khuyết
    let idx = 0;
    while (list.length < 5) {
      list.push(defaults[idx % defaults.length]);
      idx++;
    }
    return list;
  };

  // Giao diện trạng thái đang tải dữ liệu dịch vụ
  if (loading) {
    return (
      <div className="flex-1 flex flex-col bg-slate-50 justify-between font-sans">
        <div className="flex-1 flex items-center justify-center py-32">
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-4"></div>
            <p className="text-gray-600 font-medium">Đang tải thông tin chi tiết dịch vụ...</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // Giao diện thông báo lỗi khi không tìm thấy dịch vụ hoặc gọi API thất bại
  if (error || !data) {
    return (
      <div className="flex-1 flex flex-col bg-slate-50 justify-between font-sans">
        <div className="max-w-4xl mx-auto px-4 pt-36 pb-24 text-center flex-1">
          <div className="bg-rose-50 border border-rose-200 rounded-3xl p-10 max-w-lg mx-auto">
            <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Không tìm thấy dịch vụ</h2>
            <p className="text-gray-600 text-sm mb-6">
              Dịch vụ bạn đang tìm kiếm không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                to="/explore"
                className="bg-sky-600 hover:bg-sky-700 text-white font-semibold px-5 py-2.5 rounded-xl transition"
              >
                Khám phá dịch vụ khác
              </Link>
              <Link
                to="/"
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-5 py-2.5 rounded-xl transition"
              >
                Về trang chủ
              </Link>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  // Chuẩn bị dữ liệu ảnh, danh sách đánh giá và điểm trung bình làm tròn 1 chữ số thập phân
  const images = getImagesList();
  const reviewsList = data.danhGia || [];
  const averageRating = parseFloat(data.diemDanhGia || (isHotel ? data.soSao : 5.0)).toFixed(1);

  return (
    <div className="flex-1 flex flex-col bg-slate-50 justify-between font-sans">
      <main className="bg-slate-50 pt-28 pb-20 flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Phần đầu trang: tên dịch vụ, điểm đánh giá, nút yêu thích, chỉ đường và so sánh khách sạn */}
          <ServiceHeader
            data={data}
            isHotel={isHotel}
            averageRating={averageRating}
            reviewsCount={data.soDanhGia || reviewsList.length}
            isFavorited={isFavorited}
            wishlistLoading={wishlistLoading}
            onToggleWishlist={handleToggleWishlist}
            onDirections={handleDirections}
            isCompared={isHotel && isCompared(data.maKhachSan)}
            onToggleCompare={isHotel ? () => toggleCompare(data) : undefined}
          />

          {/* Thư viện hình ảnh của dịch vụ */}
          <ServiceGallery
            images={images}
            serviceName={data.ten}
          />

          {/* Bố cục chính 2 cột: nội dung chi tiết bên trái và khung thao tác bên phải */}
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Cột nội dung chính bên trái */}
            <div className="flex-1 space-y-10">
              {/* Khối thông tin mô tả, tiện nghi và đặc điểm dịch vụ */}
              <ServiceInfo
                data={data}
                isHotel={isHotel}
                isAttraction={isAttraction}
              />

              {/* Khối gợi ý các dịch vụ và điểm tham quan lân cận */}
              <ServiceNearby
                serviceId={isHotel ? data.maKhachSan : data.maDiemTQ}
                isHotel={isHotel}
                serviceName={data.ten}
                regionName={data.tinhThanh || data.tenDiaDiem || ''}
                onNavigateService={(targetType, targetId) =>
                  navigate(`/service/${targetType}/${targetId}`)
                }
                formatCurrency={formatCurrency}
              />

              {/* Khối xem, gửi, chỉnh sửa và xóa đánh giá của người dùng */}
              <ServiceReviews
                reviewsList={reviewsList}
                averageRating={averageRating}
                isAuthenticated={isAuthenticated}
                currentUser={user}
                reviewRating={reviewRating}
                setReviewRating={setReviewRating}
                hoverRating={hoverRating}
                setHoverRating={setHoverRating}
                reviewComment={reviewComment}
                setReviewComment={setReviewComment}
                submittingReview={submittingReview}
                reviewSuccessMsg={reviewSuccessMsg}
                reviewWarningMsg={reviewWarningMsg}
                reviewErrorMsg={reviewErrorMsg}
                onReviewSubmit={handleReviewSubmit}
                onReviewUpdate={handleReviewUpdate}
                onReviewDelete={handleReviewDelete}
                onNavigateLogin={() =>
                  navigate('/login', { state: { from: locationState.pathname } })
                }
                formatDate={formatDate}
              />
            </div>

            {/* Thanh bên phải: giá tham khảo, nút đặt phòng đối tác, chỉ đường và mở tư vấn */}
            <ServiceSidebar
              data={data}
              isHotel={isHotel}
              averageRating={averageRating}
              reviewsCount={data.soDanhGia || reviewsList.length}
              onAffiliateBooking={handleAffiliateBooking}
              onDirections={handleDirections}
              onOpenContactModal={() => setShowContactModal(true)}
              formatCurrency={formatCurrency}
            />
          </div>
        </div>
      </main>

      {/* Hộp thoại liên hệ tư vấn dịch vụ */}
      {showContactModal && (
        <ServiceContactModal
          serviceName={data.ten}
          onClose={() => setShowContactModal(false)}
        />
      )}

      {/* Chân trang */}
      <Footer />
    </div>
  );
};

export default ServiceDetail;
