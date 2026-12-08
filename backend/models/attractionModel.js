// Nạp pool kết nối (dùng cho transaction) và hàm query dùng chung với cơ sở dữ liệu PostgreSQL
const { pool, query } = require('../config/db');
// Nạp hàm tiện ích tạo đoạn SQL tính điểm phù hợp (match_score) của điểm tham quan theo sở thích người dùng
const { buildAttractionMatchScoreSql } = require('../utils/recommendation');

// Lấy danh sách điểm tham quan có hỗ trợ lọc theo địa điểm, loại hình, từ khóa tìm kiếm và cá nhân hóa theo người dùng
const getAllAttractions = async (
  { maDiaDiem = '', maLoaiHinh = '', search = '' } = {},
  currentUserId = null
) => {
  // Mảng lưu các điều kiện cho mệnh đề WHERE và mảng giá trị tham số tương ứng ($1, $2, ...)
  const conditions = [];
  const params = [];

  // Lưu vị trí tham số của currentUserId trong mảng params (nếu người dùng đã đăng nhập)
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Tạo các cột SQL tính điểm gợi ý (match_score, matched_loai_hinh) gắn với alias bảng 'tq'
  const { selectFields } = buildAttractionMatchScoreSql(userParamIdx, 'tq');

  // Lọc chính xác theo mã địa điểm nếu có truyền maDiaDiem
  if (maDiaDiem) {
    params.push(maDiaDiem);
    conditions.push(`tq.madiadiem = $${params.length}`);
  }

  // Lọc theo từ khóa tìm kiếm (không phân biệt hoa thường) trên tên hoặc địa chỉ điểm tham quan
  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(`(LOWER(tq.ten) LIKE $${pIdx} OR LOWER(COALESCE(tq.diachi, '')) LIKE $${pIdx})`);
  }

  // Lọc theo danh sách mã loại hình (ngăn cách bởi dấu phẩy), chỉ lấy điểm tham quan thuộc ít nhất một loại hình đã chọn
  if (maLoaiHinh) {
    const categories = maLoaiHinh.split(',').map((c) => c.trim()).filter(Boolean);
    if (categories.length > 0) {
      params.push(categories);
      const pIdx = params.length;
      conditions.push(`
        EXISTS (
          SELECT 1 FROM DiemThamQuan_LoaiHinh tl2
          WHERE tl2.madiemtq = tq.madiemtq AND tl2.maloaihinh = ANY($${pIdx})
        )
      `);
    }
  }

  // Ghép các điều kiện lọc bằng toán tử AND thành mệnh đề WHERE hoàn chỉnh
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Truy vấn danh sách điểm tham quan kèm thông tin địa điểm, ảnh đại diện (ảnh đầu tiên theo thutu),
  // mảng tên/mã loại hình, danh sách hoạt động dạng JSON, điểm và số lượt đánh giá đã duyệt (mặc định 5.0 nếu chưa có),
  // trạng thái yêu thích của người dùng hiện tại và các cột điểm gợi ý; sắp xếp ưu tiên theo match_score rồi điểm đánh giá
  const sql = `
    SELECT 
      tq.madiemtq,
      tq.madiadiem,
      tq.ten,
      tq.mota,
      tq.vido,
      tq.kinhdo,
      tq.diachi,
      tq.giave,
      tq.giomocua,
      tq.diemnoibat,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      (
        SELECT media_url 
        FROM MediaDiemThamQuan 
        WHERE madiemtq = tq.madiemtq AND media_type = 'image' 
        ORDER BY thutu ASC LIMIT 1
      ) AS anh_dai_dien,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT lh.maloaihinh) FILTER (WHERE lh.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      COALESCE(
        (
          SELECT JSON_AGG(
            JSON_BUILD_OBJECT(
              'maHoatDong', hd.mahoatdong,
              'ten', hd.ten,
              'icon', hd.icon,
              'ghiChu', th.ghichu,
              'thuTu', th.thutu
            ) ORDER BY th.thutu
          )
          FROM DiemThamQuan_HoatDong th
          JOIN HoatDong hd ON th.mahoatdong = hd.mahoatdong
          WHERE th.madiemtq = tq.madiemtq
        ),
        '[]'::JSON
      ) AS hoat_dong,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        5.0
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      ${userParamIdx ? `EXISTS (SELECT 1 FROM YeuThich yt WHERE yt.manguoidung = $${userParamIdx} AND yt.madiemtq = tq.madiemtq) AS is_favorited,` : 'FALSE AS is_favorited,'}
      ${selectFields}
    FROM DiemThamQuan tq
    JOIN DiaDiem d ON tq.madiadiem = d.madiadiem
    LEFT JOIN DiemThamQuan_LoaiHinh tl ON tq.madiemtq = tl.madiemtq
    LEFT JOIN LoaiHinhDuLich lh ON tl.maloaihinh = lh.maloaihinh
    ${whereClause}
    GROUP BY tq.madiemtq, d.ten, d.tinhthanh
    ORDER BY ${userParamIdx ? 'match_score DESC,' : ''} diem_danh_gia DESC, tq.madiemtq ASC
  `;

  // Thực thi truy vấn với danh sách tham số đã xây dựng
  const result = await query(sql, params);
  // Chuẩn hóa từng dòng dữ liệu từ tên cột snake_case/chữ thường trong DB sang object camelCase cho API
  return result.rows.map((row) => ({
    maDiemTQ: row.madiemtq,
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    moTa: row.mota,
    // Ép kiểu tọa độ về số thực nếu có dữ liệu, ngược lại trả về null
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    diaChi: row.diachi,
    giaVe: row.giave,
    gioMoCua: row.giomocua,
    diemNoiBat: row.diemnoibat,
    tenDiaDiem: row.ten_dia_diem,
    tinhThanh: row.tinhthanh,
    // Dùng ảnh mặc định nếu điểm tham quan chưa có ảnh đại diện
    anhDaiDien: row.anh_dai_dien || '/images/cau_vang.jpg',
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh,
    // Parse chuỗi JSON hoạt động nếu driver trả về dạng string, mặc định mảng rỗng
    hoatDong: typeof row.hoat_dong === 'string' ? JSON.parse(row.hoat_dong) : (row.hoat_dong || []),
    diemDanhGia: parseFloat(row.diem_danh_gia),
    soDanhGia: row.so_danh_gia,
    isFavorited: row.is_favorited,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
  }));
};

// Lấy thông tin chi tiết đầy đủ của một điểm tham quan theo mã (kèm media, hoạt động và danh sách đánh giá)
const getById = async (maDiemTQ, currentUserId = null) => {
  // Tham số $1 luôn là mã điểm tham quan; nếu có currentUserId thì thêm vào $2
  const params = [maDiemTQ];
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Tạo các cột SQL tính điểm gợi ý cho điểm tham quan hiện tại
  const { selectFields } = buildAttractionMatchScoreSql(userParamIdx, 'tq');

  // Truy vấn thông tin chính của điểm tham quan theo $1 (madiemtq), kèm loại hình, điểm đánh giá,
  // trạng thái yêu thích (theo $2 nếu đăng nhập) và điểm phù hợp sở thích
  const mainSql = `
    SELECT 
      tq.madiemtq,
      tq.madiadiem,
      tq.ten,
      tq.mota,
      tq.vido,
      tq.kinhdo,
      tq.diachi,
      tq.giave,
      tq.giomocua,
      tq.diemnoibat,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT tl.maloaihinh) FILTER (WHERE tl.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        5.0
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      ${userParamIdx ? `EXISTS (SELECT 1 FROM YeuThich yt WHERE yt.manguoidung = $${userParamIdx} AND yt.madiemtq = tq.madiemtq) AS is_favorited,` : 'FALSE AS is_favorited,'}
      ${selectFields}
    FROM DiemThamQuan tq
    JOIN DiaDiem d ON tq.madiadiem = d.madiadiem
    LEFT JOIN DiemThamQuan_LoaiHinh tl ON tq.madiemtq = tl.madiemtq
    LEFT JOIN LoaiHinhDuLich lh ON tl.maloaihinh = lh.maloaihinh
    WHERE tq.madiemtq = $1
    GROUP BY tq.madiemtq, d.ten, d.tinhthanh
  `;

  // Chạy truy vấn chính; nếu không tìm thấy bản ghi thì trả về null
  const mainRes = await query(mainSql, params);
  if (mainRes.rows.length === 0) return null;
  const row = mainRes.rows[0];

  // Truy vấn danh sách hình ảnh/video của điểm tham quan ($1 = maDiemTQ), sắp xếp theo thứ tự hiển thị tăng dần
  const mediaRes = await query(
    'SELECT mamediadtq, thutu, media_url, media_type FROM MediaDiemThamQuan WHERE madiemtq = $1 ORDER BY thutu ASC',
    [maDiemTQ]
  );

  // Truy vấn danh sách hoạt động trải nghiệm gắn với điểm tham quan ($1 = maDiemTQ), sắp xếp theo thứ tự tăng dần
  const activitiesRes = await query(
    `SELECT hd.mahoatdong, hd.ten, hd.icon, th.ghichu, th.thutu
     FROM DiemThamQuan_HoatDong th
     JOIN HoatDong hd ON th.mahoatdong = hd.mahoatdong
     WHERE th.madiemtq = $1
     ORDER BY th.thutu ASC`,
    [maDiemTQ]
  );

  // Truy vấn danh sách đánh giá đã được duyệt kèm thông tin người dùng ($1 = maDiemTQ), mới nhất lên đầu
  const reviewsRes = await query(
    `SELECT dg.madanhgiadtq, dg.manguoidung, u.hoten, u.avatar_url, dg.danhgia, dg.binhluan, dg.created_at
     FROM DanhGiaDiemTQ dg
     JOIN NguoiDung u ON dg.manguoidung = u.manguoidung
     WHERE dg.madiemtq = $1 AND dg.trangthai = 'Approved'
     ORDER BY dg.created_at DESC`,
    [maDiemTQ]
  );

  // Tổng hợp và chuẩn hóa dữ liệu chính cùng các danh sách con (media, hoạt động, đánh giá) sang định dạng camelCase
  return {
    maDiemTQ: row.madiemtq,
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    moTa: row.mota,
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    diaChi: row.diachi,
    giaVe: row.giave,
    gioMoCua: row.giomocua,
    diemNoiBat: row.diemnoibat,
    tenDiaDiem: row.ten_dia_diem,
    tinhThanh: row.tinhthanh,
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh,
    diemDanhGia: parseFloat(row.diem_danh_gia),
    soDanhGia: row.so_danh_gia,
    isFavorited: row.is_favorited,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
    // Chuẩn hóa danh sách media
    media: mediaRes.rows.map((m) => ({
      maMedia: m.mamediadtq,
      thuTu: m.thutu,
      url: m.media_url,
      type: m.media_type,
    })),
    // Chuẩn hóa danh sách hoạt động
    hoatDong: activitiesRes.rows.map((a) => ({
      maHoatDong: a.mahoatdong,
      ten: a.ten,
      icon: a.icon,
      ghiChu: a.ghichu,
    })),
    // Chuẩn hóa danh sách đánh giá (ép kiểu số sao đánh giá về float)
    danhGia: reviewsRes.rows.map((r) => ({
      maDanhGia: r.madanhgiadtq,
      maNguoiDung: r.manguoidung,
      hoTen: r.hoten,
      avatarUrl: r.avatar_url,
      danhGia: parseFloat(r.danhgia),
      binhLuan: r.binhluan,
      createdAt: r.created_at,
    })),
  };
};

// Lấy danh sách điểm tham quan gợi ý trong cùng một địa điểm, giới hạn số lượng trả về (mặc định 6)
const getSuggestedAttractions = async (maDiaDiem, currentUserId = null, limit = 6) => {
  // Tận dụng getAllAttractions (đã sắp xếp theo độ phù hợp và điểm đánh giá) rồi cắt lấy top phần tử đầu
  return getAllAttractions({ maDiaDiem }, currentUserId).then((list) => list.slice(0, limit));
};

// Thêm mới một bản ghi đánh giá điểm tham quan với trạng thái kiểm duyệt ('Approved' hoặc 'Flagged')
const addReview = async (maNguoiDung, maDiemTQ, danhGia, binhLuan, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  // Tham số: $1 = mã người dùng, $2 = mã điểm tham quan, $3 = số sao đánh giá, $4 = nội dung bình luận, $5 = trạng thái kiểm duyệt
  const insertSql = `
    INSERT INTO DanhGiaDiemTQ (manguoidung, madiemtq, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maDiemTQ, danhGia, binhLuan, safeStatus]);
  return res.rows[0];
};

// Thêm mới hoặc cập nhật đánh giá nếu người dùng đã từng đánh giá điểm tham quan này trước đó
const upsertReview = async (maNguoiDung, maDiemTQ, danhGia, binhLuan, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  // Kiểm tra xem đã tồn tại đánh giá của người dùng ($1) cho điểm tham quan ($2) hay chưa
  const checkSql = 'SELECT madanhgiadtq FROM DanhGiaDiemTQ WHERE manguoidung = $1 AND madiemtq = $2';
  const checkRes = await query(checkSql, [maNguoiDung, maDiemTQ]);

  if (checkRes.rows.length > 0) {
    // Nếu đã có đánh giá thì cập nhật số sao ($1), bình luận ($2), trạng thái ($3) và thời gian theo ($4, $5)
    const updateSql = `
      UPDATE DanhGiaDiemTQ
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND madiemtq = $5
      RETURNING *
    `;
    const res = await query(updateSql, [danhGia, binhLuan, safeStatus, maNguoiDung, maDiemTQ]);
    return res.rows[0];
  }

  // Nếu chưa có đánh giá thì chèn bản ghi mới ($1 = người dùng, $2 = điểm tham quan, $3 = số sao, $4 = bình luận, $5 = trạng thái)
  const insertSql = `
    INSERT INTO DanhGiaDiemTQ (manguoidung, madiemtq, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maDiemTQ, danhGia, binhLuan, safeStatus]);
  return res.rows[0];
};

// Cập nhật đánh giá của chính người dùng (hỗ trợ xác định theo mã đánh giá cụ thể hoặc theo mã điểm tham quan)
const updateUserReview = async (maNguoiDung, maDiemTQ, danhGia, binhLuan, maDanhGia = null, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  let updateSql;
  let params;
  if (maDanhGia) {
    // Cập nhật đúng bản ghi đánh giá theo mã người dùng ($4) và mã đánh giá ($5) để đảm bảo quyền sở hữu
    updateSql = `
      UPDATE DanhGiaDiemTQ
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND madanhgiadtq = $5
      RETURNING *
    `;
    params = [danhGia, binhLuan, safeStatus, maNguoiDung, maDanhGia];
  } else {
    // Trường hợp không truyền mã đánh giá, cập nhật theo cặp mã người dùng ($4) và mã điểm tham quan ($5)
    updateSql = `
      UPDATE DanhGiaDiemTQ
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND madiemtq = $5
      RETURNING *
    `;
    params = [danhGia, binhLuan, safeStatus, maNguoiDung, maDiemTQ];
  }
  const res = await query(updateSql, params);
  // Trả về bản ghi sau cập nhật, hoặc null nếu không tìm thấy bản ghi phù hợp
  return res.rows[0] || null;
};

// Xóa đánh giá của chính người dùng theo mã đánh giá (nếu có) hoặc theo mã điểm tham quan
const deleteUserReview = async (maNguoiDung, maDiemTQ, maDanhGia = null) => {
  let deleteSql;
  let params;
  if (maDanhGia) {
    // Xóa theo mã người dùng ($1) và mã đánh giá ($2)
    deleteSql = 'DELETE FROM DanhGiaDiemTQ WHERE manguoidung = $1 AND madanhgiadtq = $2 RETURNING *';
    params = [maNguoiDung, maDanhGia];
  } else {
    // Xóa theo mã người dùng ($1) và mã điểm tham quan ($2)
    deleteSql = 'DELETE FROM DanhGiaDiemTQ WHERE manguoidung = $1 AND madiemtq = $2 RETURNING *';
    params = [maNguoiDung, maDiemTQ];
  }
  const res = await query(deleteSql, params);
  // Trả về bản ghi vừa xóa, hoặc null nếu không có dòng nào bị xóa
  return res.rows[0] || null;
};

// Tạo mới một điểm tham quan cùng các bảng liên kết (loại hình, hoạt động, media) trong cùng một transaction
const createAttraction = async (data, loaiHinhList = [], hoatDongList = [], mediaList = []) => {
  // Lấy một kết nối riêng từ pool để quản lý transaction
  const client = await pool.connect();
  try {
    // Bắt đầu transaction để đảm bảo toàn vẹn dữ liệu giữa bảng chính và các bảng phụ
    await client.query('BEGIN');

    // Kiểm tra và chuyển đổi vĩ độ, kinh độ sang kiểu số thực hợp lệ (hoặc null nếu rỗng/không phải số)
    const viDo = (data.viDo !== undefined && data.viDo !== null && data.viDo !== '' && !isNaN(Number(data.viDo)))
      ? parseFloat(data.viDo)
      : null;
    const kinhDo = (data.kinhDo !== undefined && data.kinhDo !== null && data.kinhDo !== '' && !isNaN(Number(data.kinhDo)))
      ? parseFloat(data.kinhDo)
      : null;

    // Chèn bản ghi điểm tham quan mới vào bảng DiemThamQuan với các tham số $1 -> $9
    const insertSql = `
      INSERT INTO DiemThamQuan (madiadiem, ten, mota, vido, kinhdo, diachi, giave, giomocua, diemnoibat)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const res = await client.query(insertSql, [
      data.maDiaDiem,
      data.ten,
      data.moTa || null,
      viDo,
      kinhDo,
      data.diaChi || null,
      data.giaVe || null,
      data.gioMoCua || null,
      data.diemNoiBat || null,
    ]);

    // Lưu bản ghi điểm tham quan vừa tạo để lấy khóa chính madiemtq cho các bảng liên kết
    const newDtq = res.rows[0];

    // Gắn danh sách loại hình du lịch vào bảng trung gian DiemThamQuan_LoaiHinh (bỏ qua nếu trùng)
    if (Array.isArray(loaiHinhList)) {
      for (const lh of loaiHinhList) {
        await client.query(
          'INSERT INTO DiemThamQuan_LoaiHinh (madiemtq, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [newDtq.madiemtq, lh]
        );
      }
    }

    // Xử lý danh sách hoạt động (chấp nhận cả chuỗi tên/mã hoặc object chi tiết)
    if (Array.isArray(hoatDongList)) {
      for (let i = 0; i < hoatDongList.length; i++) {
        const hd = hoatDongList[i];
        // Trích xuất tên hoặc mã hoạt động, ghi chú, thứ tự hiển thị và icon tùy chỉnh
        const activityText = (typeof hd === 'string' ? hd : (hd?.ten || hd?.maHoatDong || '')).trim();
        const ghiChu = typeof hd === 'object' ? (hd?.ghiChu || null) : null;
        const thuTu = typeof hd === 'object' ? (hd?.thuTu || i + 1) : i + 1;
        const explicitIcon = typeof hd === 'object' && hd?.icon ? String(hd.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        // Bỏ qua phần tử nếu không có tên/mã hoạt động hợp lệ
        if (!activityText) continue;

        let activityId = null;
        // Nếu chuỗi khớp định dạng mã hoạt động (ví dụ HD01, HD12) thì dùng trực tiếp mã đó
        if (/^HD\d+$/i.test(activityText)) {
          activityId = activityText.toUpperCase();
          // Cập nhật icon mới cho hoạt động nếu người dùng có chỉ định rõ icon
          if (explicitIcon) {
            await client.query('UPDATE HoatDong SET icon = $1 WHERE mahoatdong = $2', [explicitIcon, activityId]);
          }
        } else {
          // Tìm hoạt động đã tồn tại theo tên (không phân biệt hoa thường) trong bảng HoatDong
          const findRes = await client.query('SELECT mahoatdong FROM HoatDong WHERE LOWER(ten) = LOWER($1)', [activityText]);
          if (findRes.rows.length > 0) {
            activityId = findRes.rows[0].mahoatdong;
            // Cập nhật lại icon nếu có truyền icon cụ thể
            if (explicitIcon) {
              await client.query('UPDATE HoatDong SET icon = $1 WHERE mahoatdong = $2', [explicitIcon, activityId]);
            }
          } else {
            // Tự động tạo mới bản ghi trong bảng HoatDong nếu tên hoạt động chưa tồn tại
            const insertHdRes = await client.query(
              'INSERT INTO HoatDong (ten, icon) VALUES ($1, $2) RETURNING mahoatdong',
              [activityText, icon]
            );
            activityId = insertHdRes.rows[0].mahoatdong;
          }
        }

        // Liên kết hoạt động với điểm tham quan mới trong bảng DiemThamQuan_HoatDong (tránh trùng lặp cặp khóa)
        if (activityId) {
          await client.query(
            'INSERT INTO DiemThamQuan_HoatDong (madiemtq, mahoatdong, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (madiemtq, mahoatdong) DO NOTHING',
            [newDtq.madiemtq, activityId, thuTu, ghiChu]
          );
        }
      }
    }

    // Lưu danh sách hình ảnh/video vào bảng MediaDiemThamQuan (hỗ trợ cả chuỗi URL lẫn object nhiều kiểu tên thuộc tính)
    if (Array.isArray(mediaList)) {
      for (let i = 0; i < mediaList.length; i++) {
        const m = mediaList[i];
        const mediaUrl = typeof m === 'string' ? m : (m?.url || m?.mediaUrl || m?.media_url);
        const mediaType = typeof m === 'object' ? (m?.type || m?.mediaType || m?.media_type || 'image') : 'image';
        const thuTu = typeof m === 'object' ? (m?.thuTu || i + 1) : i + 1;
        if (mediaUrl) {
          await client.query(
            'INSERT INTO MediaDiemThamQuan (madiemtq, thutu, media_url, media_type) VALUES ($1, $2, $3, $4)',
            [newDtq.madiemtq, thuTu, mediaUrl, mediaType]
          );
        }
      }
    }

    // Xác nhận hoàn tất toàn bộ thay đổi trong transaction
    await client.query('COMMIT');
    // Truy vấn lại toàn bộ thông tin chi tiết chuẩn hóa của điểm tham quan vừa tạo để trả về
    return getById(newDtq.madiemtq);
  } catch (err) {
    // Hoàn tác toàn bộ thay đổi nếu có bất kỳ lỗi nào xảy ra trong quá trình tạo
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Luôn giải phóng kết nối trả lại cho pool dù thành công hay thất bại
    client.release();
  }
};

// Cập nhật thông tin điểm tham quan và đồng bộ lại các danh sách liên quan (nếu được truyền dưới dạng mảng) trong một transaction
const updateAttraction = async (maDiemTQ, data, loaiHinhList = null, hoatDongList = null, mediaList = null) => {
  // Lấy kết nối riêng từ pool để chạy transaction
  const client = await pool.connect();
  try {
    // Bắt đầu transaction
    await client.query('BEGIN');

    // Chuẩn hóa vĩ độ, kinh độ về số thực hoặc null nếu giá trị không hợp lệ
    const viDo = (data.viDo !== undefined && data.viDo !== null && data.viDo !== '' && !isNaN(Number(data.viDo)))
      ? parseFloat(data.viDo)
      : null;
    const kinhDo = (data.kinhDo !== undefined && data.kinhDo !== null && data.kinhDo !== '' && !isNaN(Number(data.kinhDo)))
      ? parseFloat(data.kinhDo)
      : null;

    // Cập nhật thông tin chính trong bảng DiemThamQuan theo $10 (madiemtq);
    // dùng COALESCE cho madiadiem ($1) và ten ($2) để giữ giá trị cũ nếu không truyền, các trường còn lại ghi theo dữ liệu mới ($3 -> $9)
    const updateSql = `
      UPDATE DiemThamQuan
      SET madiadiem = COALESCE($1, madiadiem),
          ten = COALESCE($2, ten),
          mota = $3,
          vido = $4,
          kinhdo = $5,
          diachi = $6,
          giave = $7,
          giomocua = $8,
          diemnoibat = $9
      WHERE madiemtq = $10
      RETURNING *
    `;
    const res = await client.query(updateSql, [
      data.maDiaDiem,
      data.ten,
      data.moTa,
      viDo,
      kinhDo,
      data.diaChi,
      data.giaVe,
      data.gioMoCua,
      data.diemNoiBat,
      maDiemTQ,
    ]);

    // Nếu không tìm thấy điểm tham quan cần sửa thì hoàn tác transaction và trả về null
    if (res.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    // Nếu có truyền mảng loại hình mới thì xóa toàn bộ liên kết cũ rồi chèn lại danh sách mới
    if (Array.isArray(loaiHinhList)) {
      await client.query('DELETE FROM DiemThamQuan_LoaiHinh WHERE madiemtq = $1', [maDiemTQ]);
      for (const lh of loaiHinhList) {
        await client.query(
          'INSERT INTO DiemThamQuan_LoaiHinh (madiemtq, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [maDiemTQ, lh]
        );
      }
    }

    // Nếu có truyền mảng hoạt động mới thì xóa liên kết cũ và đồng bộ lại từng hoạt động
    if (Array.isArray(hoatDongList)) {
      await client.query('DELETE FROM DiemThamQuan_HoatDong WHERE madiemtq = $1', [maDiemTQ]);
      for (let i = 0; i < hoatDongList.length; i++) {
        const hd = hoatDongList[i];
        // Tách tên/mã hoạt động, ghi chú, thứ tự và icon tùy chỉnh
        const activityText = (typeof hd === 'string' ? hd : (hd?.ten || hd?.maHoatDong || '')).trim();
        const ghiChu = typeof hd === 'object' ? (hd?.ghiChu || null) : null;
        const thuTu = typeof hd === 'object' ? (hd?.thuTu || i + 1) : i + 1;
        const explicitIcon = typeof hd === 'object' && hd?.icon ? String(hd.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        // Bỏ qua mục rỗng
        if (!activityText) continue;

        let activityId = null;
        // Nếu chuỗi có dạng mã HD + số thì sử dụng trực tiếp làm khóa chính
        if (/^HD\d+$/i.test(activityText)) {
          activityId = activityText.toUpperCase();
          if (explicitIcon) {
            await client.query('UPDATE HoatDong SET icon = $1 WHERE mahoatdong = $2', [explicitIcon, activityId]);
          }
        } else {
          // Tìm hoạt động theo tên trong bảng HoatDong (không phân biệt hoa thường)
          const findRes = await client.query('SELECT mahoatdong FROM HoatDong WHERE LOWER(ten) = LOWER($1)', [activityText]);
          if (findRes.rows.length > 0) {
            activityId = findRes.rows[0].mahoatdong;
            if (explicitIcon) {
              await client.query('UPDATE HoatDong SET icon = $1 WHERE mahoatdong = $2', [explicitIcon, activityId]);
            }
          } else {
            // Tự động thêm hoạt động mới vào bảng HoatDong nếu chưa tồn tại
            const insertHdRes = await client.query(
              'INSERT INTO HoatDong (ten, icon) VALUES ($1, $2) RETURNING mahoatdong',
              [activityText, icon]
            );
            activityId = insertHdRes.rows[0].mahoatdong;
          }
        }

        // Gắn lại hoạt động vào bảng DiemThamQuan_HoatDong
        if (activityId) {
          await client.query(
            'INSERT INTO DiemThamQuan_HoatDong (madiemtq, mahoatdong, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (madiemtq, mahoatdong) DO NOTHING',
            [maDiemTQ, activityId, thuTu, ghiChu]
          );
        }
      }
    }

    // Nếu có truyền mảng media mới thì xóa toàn bộ media cũ của điểm tham quan và chèn lại danh sách mới
    if (Array.isArray(mediaList)) {
      await client.query('DELETE FROM MediaDiemThamQuan WHERE madiemtq = $1', [maDiemTQ]);
      for (let i = 0; i < mediaList.length; i++) {
        const m = mediaList[i];
        const mediaUrl = typeof m === 'string' ? m : (m?.url || m?.mediaUrl || m?.media_url);
        const mediaType = typeof m === 'object' ? (m?.type || m?.mediaType || m?.media_type || 'image') : 'image';
        const thuTu = typeof m === 'object' ? (m?.thuTu || i + 1) : i + 1;
        if (mediaUrl) {
          await client.query(
            'INSERT INTO MediaDiemThamQuan (madiemtq, thutu, media_url, media_type) VALUES ($1, $2, $3, $4)',
            [maDiemTQ, thuTu, mediaUrl, mediaType]
          );
        }
      }
    }

    // Xác nhận lưu toàn bộ cập nhật vào cơ sở dữ liệu
    await client.query('COMMIT');
    // Trả về dữ liệu đầy đủ mới nhất của điểm tham quan
    return getById(maDiemTQ);
  } catch (err) {
    // Hoàn tác toàn bộ thay đổi khi có lỗi phát sinh
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Giải phóng kết nối về lại pool
    client.release();
  }
};

// Xóa một điểm tham quan theo mã ($1 = maDiemTQ), trả về true nếu xóa thành công
const deleteAttraction = async (maDiemTQ) => {
  const result = await query('DELETE FROM DiemThamQuan WHERE madiemtq = $1 RETURNING madiemtq', [maDiemTQ]);
  return result.rows.length > 0;
};

// Kiểm tra trùng tên điểm tham quan trong cùng một địa danh (không phân biệt hoa thường và bỏ khoảng trắng thừa)
const findByDuplicateNameInLocation = async (ten, maDiaDiem, excludeId = null) => {
  if (!ten || !String(ten).trim() || !maDiaDiem) return null;
  const params = [String(ten).trim(), maDiaDiem];
  let sql = `
    SELECT madiemtq, ten, madiadiem
    FROM DiemThamQuan
    WHERE LOWER(REGEXP_REPLACE(TRIM(ten), '\\s+', ' ', 'g')) = LOWER(REGEXP_REPLACE(TRIM($1), '\\s+', ' ', 'g'))
      AND madiadiem = $2
  `;
  if (excludeId) {
    params.push(excludeId);
    sql += ' AND madiemtq <> $3';
  }
  sql += ' LIMIT 1';
  const result = await query(sql, params);
  return result.rows[0] || null;
};

// Xuất các hàm thao tác dữ liệu điểm tham quan để controller sử dụng
module.exports = {
  getAllAttractions,
  getById,
  findByDuplicateNameInLocation,
  getSuggestedAttractions,
  addReview,
  upsertReview,
  updateUserReview,
  deleteUserReview,
  createAttraction,
  updateAttraction,
  deleteAttraction,
};
