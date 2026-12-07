/**
 * Tiện ích hỗ trợ xây dựng các đoạn SQL tính toán độ phù hợp theo sở thích người dùng
 * theo hướng lọc dựa trên nội dung (Content-based Filtering).
 *
 * Cơ chế chấm điểm gợi ý:
 * - match_score: Đếm số lượng loại hình du lịch phân biệt (MaLoaiHinh) trùng khớp
 *   giữa đối tượng (Địa điểm / Điểm tham quan / Khách sạn) và bảng SoThichNguoiDung của người dùng.
 *   Điểm càng cao nghĩa là đối tượng càng khớp nhiều sở thích của người dùng đó.
 * - matched_loai_hinh: Gom danh sách tên các loại hình du lịch trùng khớp (ARRAY_AGG)
 *   để hiển thị lý do gợi ý trên giao diện.
 */

/**
 * Sinh đoạn câu lệnh SELECT tính match_score và matched_loai_hinh cho bảng DiaDiem (bí danh mặc định: d).
 * @param {number|null|undefined} userParamIndex - Vị trí tham số ($1, $2, ...) của MaNguoiDung trong câu truy vấn PostgreSQL
 * @returns {{selectFields: string, joinClause?: string}}
 */
const buildLocationMatchScoreSql = (userParamIndex) => {
  // Trường hợp khách chưa đăng nhập (không có tham số user): trả về điểm mặc định 0 và mảng rỗng
  if (!userParamIndex) {
    return {
      selectFields: `
        0 AS match_score,
        ARRAY[]::TEXT[] AS matched_loai_hinh
      `,
      joinClause: '',
    };
  }

  // Trường hợp đã đăng nhập: dùng 2 truy vấn con (subquery) đối chiếu DiaDiem_LoaiHinh với SoThichNguoiDung
  // Dùng COALESCE để đảm bảo luôn nhận về 0 và mảng rỗng thay vì NULL khi không có loại hình nào trùng khớp
  return {
    selectFields: `
      COALESCE(
        (
          SELECT COUNT(DISTINCT dl.MaLoaiHinh)::INT
          FROM DiaDiem_LoaiHinh dl
          JOIN SoThichNguoiDung st ON dl.MaLoaiHinh = st.MaLoaiHinh
          WHERE dl.MaDiaDiem = d.MaDiaDiem AND st.MaNguoiDung = $${userParamIndex}
        ), 0
      ) AS match_score,
      COALESCE(
        (
          SELECT ARRAY_AGG(lh.Ten)
          FROM DiaDiem_LoaiHinh dl
          JOIN SoThichNguoiDung st ON dl.MaLoaiHinh = st.MaLoaiHinh
          JOIN LoaiHinhDuLich lh ON dl.MaLoaiHinh = lh.MaLoaiHinh
          WHERE dl.MaDiaDiem = d.MaDiaDiem AND st.MaNguoiDung = $${userParamIndex}
        ), ARRAY[]::VARCHAR[]
      ) AS matched_loai_hinh
    `,
  };
};

/**
 * Sinh đoạn câu lệnh SELECT tính match_score và matched_loai_hinh cho bảng DiemThamQuan.
 * @param {number|null|undefined} userParamIndex - Vị trí tham số PostgreSQL của MaNguoiDung
 * @param {string} attractionAlias - Bí danh bảng DiemThamQuan trong câu truy vấn chính (mặc định là 'tq')
 * @returns {{selectFields: string}}
 */
const buildAttractionMatchScoreSql = (userParamIndex, attractionAlias = 'tq') => {
  // Khi không xác định người dùng: trả về điểm khớp bằng 0 và danh sách loại hình trùng khớp rỗng
  if (!userParamIndex) {
    return {
      selectFields: `
        0 AS match_score,
        ARRAY[]::TEXT[] AS matched_loai_hinh
      `,
    };
  }

  // Đếm số loại hình trùng khớp giữa DiemThamQuan_LoaiHinh và SoThichNguoiDung, đồng thời gom tên các loại hình đó
  return {
    selectFields: `
      COALESCE(
        (
          SELECT COUNT(DISTINCT tl.MaLoaiHinh)::INT
          FROM DiemThamQuan_LoaiHinh tl
          JOIN SoThichNguoiDung st ON tl.MaLoaiHinh = st.MaLoaiHinh
          WHERE tl.MaDiemTQ = ${attractionAlias}.MaDiemTQ AND st.MaNguoiDung = $${userParamIndex}
        ), 0
      ) AS match_score,
      COALESCE(
        (
          SELECT ARRAY_AGG(lh.Ten)
          FROM DiemThamQuan_LoaiHinh tl
          JOIN SoThichNguoiDung st ON tl.MaLoaiHinh = st.MaLoaiHinh
          JOIN LoaiHinhDuLich lh ON tl.MaLoaiHinh = lh.MaLoaiHinh
          WHERE tl.MaDiemTQ = ${attractionAlias}.MaDiemTQ AND st.MaNguoiDung = $${userParamIndex}
        ), ARRAY[]::VARCHAR[]
      ) AS matched_loai_hinh
    `,
  };
};

/**
 * Sinh đoạn câu lệnh SELECT tính match_score và matched_loai_hinh cho bảng KhachSan.
 * @param {number|null|undefined} userParamIndex - Vị trí tham số PostgreSQL của MaNguoiDung
 * @param {string} hotelAlias - Bí danh bảng KhachSan trong câu truy vấn chính (mặc định là 'ks')
 * @returns {{selectFields: string}}
 */
const buildHotelMatchScoreSql = (userParamIndex, hotelAlias = 'ks') => {
  // Khi người dùng chưa đăng nhập: trả về điểm mặc định 0 và mảng loại hình rỗng
  if (!userParamIndex) {
    return {
      selectFields: `
        0 AS match_score,
        ARRAY[]::TEXT[] AS matched_loai_hinh
      `,
    };
  }

  // Đếm số loại hình trùng khớp giữa KhachSan_LoaiHinh và SoThichNguoiDung, đồng thời gom tên các loại hình khớp
  return {
    selectFields: `
      COALESCE(
        (
          SELECT COUNT(DISTINCT kl.MaLoaiHinh)::INT
          FROM KhachSan_LoaiHinh kl
          JOIN SoThichNguoiDung st ON kl.MaLoaiHinh = st.MaLoaiHinh
          WHERE kl.MaKhachSan = ${hotelAlias}.MaKhachSan AND st.MaNguoiDung = $${userParamIndex}
        ), 0
      ) AS match_score,
      COALESCE(
        (
          SELECT ARRAY_AGG(lh.Ten)
          FROM KhachSan_LoaiHinh kl
          JOIN SoThichNguoiDung st ON kl.MaLoaiHinh = st.MaLoaiHinh
          JOIN LoaiHinhDuLich lh ON kl.MaLoaiHinh = lh.MaLoaiHinh
          WHERE kl.MaKhachSan = ${hotelAlias}.MaKhachSan AND st.MaNguoiDung = $${userParamIndex}
        ), ARRAY[]::VARCHAR[]
      ) AS matched_loai_hinh
    `,
  };
};

// Xuất 3 hàm tạo câu lệnh SQL chấm điểm gợi ý theo sở thích
module.exports = {
  buildLocationMatchScoreSql,
  buildAttractionMatchScoreSql,
  buildHotelMatchScoreSql,
};

