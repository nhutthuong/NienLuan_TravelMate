// Nạp pool kết nối (dùng cho transaction) và hàm query dùng chung với cơ sở dữ liệu PostgreSQL
const { pool, query } = require('../config/db');
// Nạp hàm tiện ích tạo đoạn SQL tính điểm phù hợp (match_score) của khách sạn theo sở thích người dùng
const { buildHotelMatchScoreSql } = require('../utils/recommendation');

// Lấy danh sách khách sạn có hỗ trợ lọc theo địa điểm, loại hình, khoảng giá, số sao, từ khóa, sắp xếp và cá nhân hóa
const getAllHotels = async (
  { maDiaDiem = '', maLoaiHinh = '', minPrice = null, maxPrice = null, soSao = null, search = '', sort = '' } = {},
  currentUserId = null
) => {
  // Mảng lưu các điều kiện lọc cho mệnh đề WHERE và mảng giá trị tham số ($1, $2, ...)
  const conditions = [];
  const params = [];

  // Lưu vị trí tham số của currentUserId trong mảng params nếu người dùng đã đăng nhập
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Tạo các cột SQL tính điểm gợi ý (match_score, matched_loai_hinh) gắn với alias bảng 'ks'
  const { selectFields } = buildHotelMatchScoreSql(userParamIdx, 'ks');

  // Lọc chính xác theo mã địa điểm nếu có truyền maDiaDiem
  if (maDiaDiem) {
    params.push(maDiaDiem);
    conditions.push(`ks.madiadiem = $${params.length}`);
  }

  // Lọc theo từ khóa tìm kiếm (không phân biệt hoa thường) trên tên hoặc địa chỉ khách sạn
  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(`(LOWER(ks.ten) LIKE $${pIdx} OR LOWER(COALESCE(ks.diachi, '')) LIKE $${pIdx})`);
  }

  // Lọc theo mức giá tham khảo tối thiểu nếu minPrice là một số hợp lệ
  if (minPrice !== null && minPrice !== undefined && minPrice !== '' && !isNaN(Number(minPrice))) {
    params.push(parseInt(minPrice, 10));
    conditions.push(`ks.giathamkhao >= $${params.length}`);
  }

  // Lọc theo mức giá tham khảo tối đa nếu maxPrice là một số hợp lệ
  if (maxPrice !== null && maxPrice !== undefined && maxPrice !== '' && !isNaN(Number(maxPrice))) {
    params.push(parseInt(maxPrice, 10));
    conditions.push(`ks.giathamkhao <= $${params.length}`);
  }

  // Lọc các khách sạn đạt hạng sao từ mức soSao trở lên nếu giá trị hợp lệ
  if (soSao !== null && soSao !== undefined && soSao !== '' && !isNaN(Number(soSao))) {
    params.push(parseFloat(soSao));
    conditions.push(`ks.sosao >= $${params.length}`);
  }

  // Lọc theo danh sách mã loại hình (ngăn cách bằng dấu phẩy), giữ lại khách sạn thuộc ít nhất một loại hình đã chọn
  if (maLoaiHinh) {
    const categories = maLoaiHinh.split(',').map((c) => c.trim()).filter(Boolean);
    if (categories.length > 0) {
      params.push(categories);
      const pIdx = params.length;
      conditions.push(`
        EXISTS (
          SELECT 1 FROM KhachSan_LoaiHinh kl2
          WHERE kl2.makhachsan = ks.makhachsan AND kl2.maloaihinh = ANY($${pIdx})
        )
      `);
    }
  }

  // Ghép các điều kiện lọc thành mệnh đề WHERE hoàn chỉnh
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Xác định tiêu chí sắp xếp kết quả (giá tăng dần, giá giảm dần, điểm đánh giá, hoặc mặc định ưu tiên match_score và số sao)
  let orderBy = '';
  if (sort === 'price_asc') {
    orderBy = 'ks.giathamkhao ASC, ks.sosao DESC';
  } else if (sort === 'price_desc') {
    orderBy = 'ks.giathamkhao DESC, ks.sosao DESC';
  } else if (sort === 'rating') {
    orderBy = 'diem_danh_gia DESC, ks.sosao DESC';
  } else {
    orderBy = userParamIdx ? 'match_score DESC, ks.sosao DESC, ks.makhachsan ASC' : 'ks.sosao DESC, ks.makhachsan ASC';
  }

  // Truy vấn danh sách khách sạn kèm tên địa điểm, tỉnh thành, ảnh đại diện đầu tiên theo thứ tự,
  // mảng tên/mã loại hình, mảng tên tiện nghi theo thứ tự, điểm trung bình và số lượt đánh giá đã duyệt
  // (mặc định lấy ks.sosao nếu chưa có đánh giá), trạng thái yêu thích và các cột điểm gợi ý
  const sql = `
    SELECT 
      ks.makhachsan,
      ks.madiadiem,
      ks.ten,
      ks.sosao,
      ks.mota,
      ks.vido,
      ks.kinhdo,
      ks.diachi,
      ks.giathamkhao,
      ks.diemnoibat,
      ks.donvitinh,
      ks.booking_url,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      (
        SELECT media_url 
        FROM MediaKhachSan 
        WHERE makhachsan = ks.makhachsan AND media_type = 'image' 
        ORDER BY thutu ASC LIMIT 1
      ) AS anh_dai_dien,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT kl.maloaihinh) FILTER (WHERE kl.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      COALESCE(
        (
          SELECT ARRAY_AGG(tn.ten ORDER BY kt.thutu ASC)
          FROM KhachSan_TienNghi kt
          JOIN TienNghi tn ON kt.matiennghi = tn.matiennghi
          WHERE kt.makhachsan = ks.makhachsan
        ), ARRAY[]::VARCHAR[]
      ) AS tien_nghi,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        ks.sosao
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      ${userParamIdx ? `EXISTS (SELECT 1 FROM YeuThich yt WHERE yt.manguoidung = $${userParamIdx} AND yt.makhachsan = ks.makhachsan) AS is_favorited,` : 'FALSE AS is_favorited,'}
      ${selectFields}
    FROM KhachSan ks
    JOIN DiaDiem d ON ks.madiadiem = d.madiadiem
    LEFT JOIN KhachSan_LoaiHinh kl ON ks.makhachsan = kl.makhachsan
    LEFT JOIN LoaiHinhDuLich lh ON kl.maloaihinh = lh.maloaihinh
    ${whereClause}
    GROUP BY ks.makhachsan, d.ten, d.tinhthanh
    ORDER BY ${orderBy}
  `;

  // Thực thi truy vấn với danh sách tham số đã chuẩn bị
  const result = await query(sql, params);
  // Chuẩn hóa dữ liệu từng dòng từ DB sang object camelCase, ép kiểu số và gắn ảnh dự phòng
  return result.rows.map((row) => ({
    maKhachSan: row.makhachsan,
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    soSao: parseFloat(row.sosao),
    moTa: row.mota,
    // Chuyển tọa độ sang số thực nếu tồn tại, ngược lại trả về null
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    diaChi: row.diachi,
    giaThamKhao: parseInt(row.giathamkhao, 10),
    diemNoiBat: row.diemnoibat,
    donViTinh: row.donvitinh,
    bookingUrl: row.booking_url,
    tenDiaDiem: row.ten_dia_diem,
    tinhThanh: row.tinhthanh,
    // Dùng ảnh mặc định nếu khách sạn chưa có ảnh đại diện
    anhDaiDien: row.anh_dai_dien || '/images/vinh_ha_long.jpg',
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh || [],
    tienNghi: row.tien_nghi,
    diemDanhGia: parseFloat(row.diem_danh_gia),
    soDanhGia: row.so_danh_gia,
    isFavorited: row.is_favorited,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
  }));
};

// Lấy thông tin chi tiết đầy đủ của một khách sạn theo mã (kèm media, tiện nghi và danh sách đánh giá)
const getById = async (maKhachSan, currentUserId = null) => {
  // Tham số $1 luôn là mã khách sạn; nếu có currentUserId thì thêm vào $2
  const params = [maKhachSan];
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Tạo các cột SQL tính điểm gợi ý cho khách sạn hiện tại
  const { selectFields } = buildHotelMatchScoreSql(userParamIdx, 'ks');

  // Truy vấn thông tin chính của khách sạn theo $1 (makhachsan), kèm địa điểm, loại hình,
  // điểm đánh giá, trạng thái yêu thích (theo $2 nếu đăng nhập) và điểm phù hợp sở thích
  const mainSql = `
    SELECT 
      ks.makhachsan,
      ks.madiadiem,
      ks.ten,
      ks.sosao,
      ks.mota,
      ks.vido,
      ks.kinhdo,
      ks.diachi,
      ks.giathamkhao,
      ks.diemnoibat,
      ks.donvitinh,
      ks.booking_url,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT kl.maloaihinh) FILTER (WHERE kl.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        ks.sosao
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      ${userParamIdx ? `EXISTS (SELECT 1 FROM YeuThich yt WHERE yt.manguoidung = $${userParamIdx} AND yt.makhachsan = ks.makhachsan) AS is_favorited,` : 'FALSE AS is_favorited,'}
      ${selectFields}
    FROM KhachSan ks
    JOIN DiaDiem d ON ks.madiadiem = d.madiadiem
    LEFT JOIN KhachSan_LoaiHinh kl ON ks.makhachsan = kl.makhachsan
    LEFT JOIN LoaiHinhDuLich lh ON kl.maloaihinh = lh.maloaihinh
    WHERE ks.makhachsan = $1
    GROUP BY ks.makhachsan, d.ten, d.tinhthanh
  `;

  // Thực thi truy vấn chính; nếu không tìm thấy khách sạn thì trả về null
  const mainRes = await query(mainSql, params);
  if (mainRes.rows.length === 0) return null;
  const row = mainRes.rows[0];

  // Truy vấn danh sách hình ảnh/video của khách sạn ($1 = maKhachSan), sắp xếp theo thứ tự tăng dần
  const mediaRes = await query(
    'SELECT mamediaks, thutu, media_url, media_type FROM MediaKhachSan WHERE makhachsan = $1 ORDER BY thutu ASC',
    [maKhachSan]
  );

  // Truy vấn danh sách tiện nghi của khách sạn kèm biểu tượng và ghi chú ($1 = maKhachSan)
  const amenitiesRes = await query(
    `SELECT tn.matiennghi, tn.ten, tn.icon, kt.ghichu, kt.thutu
     FROM KhachSan_TienNghi kt
     JOIN TienNghi tn ON kt.matiennghi = tn.matiennghi
     WHERE kt.makhachsan = $1
     ORDER BY kt.thutu ASC`,
    [maKhachSan]
  );

  // Truy vấn danh sách đánh giá đã duyệt kèm thông tin người viết ($1 = maKhachSan), mới nhất lên đầu
  const reviewsRes = await query(
    `SELECT dg.madanhgiaks, dg.manguoidung, u.hoten, u.avatar_url, dg.danhgia, dg.binhluan, dg.created_at
     FROM DanhGiaKhachSan dg
     JOIN NguoiDung u ON dg.manguoidung = u.manguoidung
     WHERE dg.makhachsan = $1 AND dg.trangthai = 'Approved'
     ORDER BY dg.created_at DESC`,
    [maKhachSan]
  );

  // Gom dữ liệu chính và các danh sách con thành đối tượng chi tiết chuẩn camelCase
  return {
    maKhachSan: row.makhachsan,
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    soSao: parseFloat(row.sosao),
    moTa: row.mota,
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    diaChi: row.diachi,
    giaThamKhao: parseInt(row.giathamkhao, 10),
    diemNoiBat: row.diemnoibat,
    donViTinh: row.donvitinh,
    bookingUrl: row.booking_url,
    tenDiaDiem: row.ten_dia_diem,
    tinhThanh: row.tinhthanh,
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh || [],
    diemDanhGia: parseFloat(row.diem_danh_gia),
    soDanhGia: row.so_danh_gia,
    isFavorited: row.is_favorited,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
    // Chuẩn hóa danh sách media
    media: mediaRes.rows.map((m) => ({
      maMedia: m.mamediaks,
      thuTu: m.thutu,
      url: m.media_url,
      type: m.media_type,
    })),
    // Chuẩn hóa danh sách tiện nghi
    tienNghi: amenitiesRes.rows.map((a) => ({
      maTienNghi: a.matiennghi,
      ten: a.ten,
      icon: a.icon,
      ghiChu: a.ghichu,
    })),
    // Chuẩn hóa danh sách đánh giá (ép kiểu điểm đánh giá sang float)
    danhGia: reviewsRes.rows.map((r) => ({
      maDanhGia: r.madanhgiaks,
      maNguoiDung: r.manguoidung,
      hoTen: r.hoten,
      avatarUrl: r.avatar_url,
      danhGia: parseFloat(r.danhgia),
      binhLuan: r.binhluan,
      createdAt: r.created_at,
    })),
  };
};

// Lấy danh sách khách sạn gợi ý trong cùng một địa điểm, giới hạn số lượng trả về (mặc định 6)
const getSuggestedHotels = async (maDiaDiem, currentUserId = null, limit = 6) => {
  // Gọi getAllHotels theo maDiaDiem (đã sắp xếp ưu tiên theo match_score và số sao) rồi cắt lấy top phần tử
  return getAllHotels({ maDiaDiem }, currentUserId).then((list) => list.slice(0, limit));
};

// Thêm mới một đánh giá khách sạn với trạng thái kiểm duyệt ('Approved' hoặc 'Flagged')
const addReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  // Tham số: $1 = mã người dùng, $2 = mã khách sạn, $3 = số sao đánh giá, $4 = nội dung bình luận, $5 = trạng thái kiểm duyệt
  const insertSql = `
    INSERT INTO DanhGiaKhachSan (manguoidung, makhachsan, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maKhachSan, danhGia, binhLuan, safeStatus]);
  return res.rows[0];
};

// Thêm mới hoặc cập nhật đánh giá nếu người dùng đã từng đánh giá khách sạn này trước đó
const upsertReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  // Kiểm tra xem đã tồn tại đánh giá của người dùng ($1) cho khách sạn ($2) hay chưa
  const checkSql = 'SELECT madanhgiaks FROM DanhGiaKhachSan WHERE manguoidung = $1 AND makhachsan = $2';
  const checkRes = await query(checkSql, [maNguoiDung, maKhachSan]);

  if (checkRes.rows.length > 0) {
    // Nếu đã tồn tại thì cập nhật số sao ($1), bình luận ($2), trạng thái duyệt ($3) và thời gian theo ($4, $5)
    const updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND makhachsan = $5
      RETURNING *
    `;
    const res = await query(updateSql, [danhGia, binhLuan, safeStatus, maNguoiDung, maKhachSan]);
    return res.rows[0];
  }

  // Nếu chưa tồn tại thì thêm mới đánh giá ($1 = người dùng, $2 = khách sạn, $3 = số sao, $4 = bình luận, $5 = trạng thái)
  const insertSql = `
    INSERT INTO DanhGiaKhachSan (manguoidung, makhachsan, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maKhachSan, danhGia, binhLuan, safeStatus]);
  return res.rows[0];
};

// Cập nhật đánh giá khách sạn của chính người dùng theo mã đánh giá (nếu có) hoặc theo mã khách sạn
const updateUserReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan, maDanhGia = null, trangThai = 'Approved') => {
  const safeStatus = ['Approved', 'Flagged'].includes(trangThai) ? trangThai : 'Approved';
  let updateSql;
  let params;
  if (maDanhGia) {
    // Cập nhật đúng bản ghi đánh giá theo mã người dùng ($4) và mã đánh giá ($5) để kiểm soát quyền sở hữu
    updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND madanhgiaks = $5
      RETURNING *
    `;
    params = [danhGia, binhLuan, safeStatus, maNguoiDung, maDanhGia];
  } else {
    // Nếu không truyền mã đánh giá thì cập nhật theo mã người dùng ($4) và mã khách sạn ($5)
    updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = $3, created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $4 AND makhachsan = $5
      RETURNING *
    `;
    params = [danhGia, binhLuan, safeStatus, maNguoiDung, maKhachSan];
  }
  const res = await query(updateSql, params);
  // Trả về bản ghi đã cập nhật hoặc null nếu không khớp bản ghi nào
  return res.rows[0] || null;
};

// Xóa đánh giá khách sạn của chính người dùng theo mã đánh giá (nếu có) hoặc theo mã khách sạn
const deleteUserReview = async (maNguoiDung, maKhachSan, maDanhGia = null) => {
  let deleteSql;
  let params;
  if (maDanhGia) {
    // Xóa theo mã người dùng ($1) và mã đánh giá ($2)
    deleteSql = 'DELETE FROM DanhGiaKhachSan WHERE manguoidung = $1 AND madanhgiaks = $2 RETURNING *';
    params = [maNguoiDung, maDanhGia];
  } else {
    // Xóa theo mã người dùng ($1) và mã khách sạn ($2)
    deleteSql = 'DELETE FROM DanhGiaKhachSan WHERE manguoidung = $1 AND makhachsan = $2 RETURNING *';
    params = [maNguoiDung, maKhachSan];
  }
  const res = await query(deleteSql, params);
  // Trả về bản ghi vừa xóa hoặc null nếu không tìm thấy
  return res.rows[0] || null;
};

// Tạo mới một khách sạn cùng các liên kết loại hình, tiện nghi và media trong cùng một transaction
const createHotel = async (data, loaiHinhList = [], tienNghiList = [], mediaList = []) => {
  // Lấy một kết nối riêng từ pool để quản lý transaction
  const client = await pool.connect();
  try {
    // Bắt đầu transaction để đảm bảo tất cả thao tác thêm bảng chính và bảng phụ thành công đồng bộ
    await client.query('BEGIN');

    // Chèn bản ghi khách sạn mới vào bảng KhachSan với các tham số $1 -> $11 (áp dụng giá trị mặc định cho soSao, giaThamKhao, donViTinh)
    const insertSql = `
      INSERT INTO KhachSan (madiadiem, ten, sosao, mota, vido, kinhdo, diachi, giathamkhao, diemnoibat, donvitinh, booking_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;
    const res = await client.query(insertSql, [
      data.maDiaDiem,
      data.ten,
      data.soSao || 5.0,
      data.moTa || null,
      data.viDo || null,
      data.kinhDo || null,
      data.diaChi || null,
      data.giaThamKhao || 0,
      data.diemNoiBat || null,
      data.donViTinh || '/đêm',
      data.bookingUrl || data.booking_url,
    ]);

    // Lấy bản ghi khách sạn vừa tạo để dùng khóa chính makhachsan cho các bảng liên kết
    const newKs = res.rows[0];

    // Xử lý danh sách loại hình du lịch (hỗ trợ cả mã, tên hoặc object chứa mã loại hình)
    if (Array.isArray(loaiHinhList)) {
      for (const lh of loaiHinhList) {
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
          // Đối chiếu mã hoặc tên loại hình trong bảng LoaiHinhDuLich để đảm bảo tồn tại khóa ngoại hợp lệ
          const foundLh = await client.query(
            'SELECT maloaihinh FROM LoaiHinhDuLich WHERE maloaihinh = $1 OR LOWER(ten) = LOWER($1) LIMIT 1',
            [String(maLh).trim()]
          );
          if (foundLh.rows.length > 0) {
            // Thêm liên kết vào bảng trung gian KhachSan_LoaiHinh (bỏ qua nếu đã tồn tại)
            await client.query(
              'INSERT INTO KhachSan_LoaiHinh (makhachsan, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [newKs.makhachsan, foundLh.rows[0].maloaihinh]
            );
          }
        }
      }
    }

    // Xử lý danh sách tiện nghi (chấp nhận chuỗi tên/mã hoặc object có tên, ghi chú, thứ tự, icon)
    if (Array.isArray(tienNghiList)) {
      for (let i = 0; i < tienNghiList.length; i++) {
        const tn = tienNghiList[i];
        // Trích xuất thông tin tiện nghi, ghi chú, thứ tự hiển thị và icon tùy chỉnh
        const amenityText = (typeof tn === 'string' ? tn : (tn?.ten || tn?.maTienNghi || tn?.matiennghi || tn?.id || '')).trim();
        const ghiChu = typeof tn === 'object' ? (tn?.ghiChu || tn?.ghichu || null) : null;
        const thuTu = typeof tn === 'object' ? (tn?.thuTu || tn?.thutu || i + 1) : i + 1;
        const explicitIcon = typeof tn === 'object' && tn?.icon ? String(tn.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        // Bỏ qua phần tử nếu không có tên hoặc mã tiện nghi
        if (!amenityText) continue;

        let amenityId = null;
        // Nếu chuỗi khớp định dạng mã tiện nghi (ví dụ TN01, TN15) thì dùng trực tiếp mã đó
        if (/^TN\d+$/i.test(amenityText)) {
          amenityId = amenityText.toUpperCase();
          // Cập nhật icon mới nếu có chỉ định rõ icon
          if (explicitIcon) {
            await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
          }
        } else {
          // Tìm tiện nghi đã có trong bảng TienNghi theo tên (không phân biệt hoa thường)
          const findRes = await client.query('SELECT matiennghi FROM TienNghi WHERE LOWER(ten) = LOWER($1)', [amenityText]);
          if (findRes.rows.length > 0) {
            amenityId = findRes.rows[0].matiennghi;
            // Cập nhật icon nếu có truyền icon cụ thể
            if (explicitIcon) {
              await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
            }
          } else {
            // Tự động tạo mới bản ghi trong bảng TienNghi nếu tiện nghi chưa tồn tại
            const insertTnRes = await client.query(
              'INSERT INTO TienNghi (ten, icon) VALUES ($1, $2) RETURNING matiennghi',
              [amenityText, icon]
            );
            amenityId = insertTnRes.rows[0].matiennghi;
          }
        }

        // Gắn tiện nghi vào khách sạn mới trong bảng KhachSan_TienNghi (bỏ qua nếu trùng cặp khóa)
        if (amenityId) {
          await client.query(
            'INSERT INTO KhachSan_TienNghi (makhachsan, matiennghi, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (makhachsan, matiennghi) DO NOTHING',
            [newKs.makhachsan, amenityId, thuTu, ghiChu]
          );
        }
      }
    }

    // Lưu danh sách hình ảnh/video của khách sạn vào bảng MediaKhachSan
    if (Array.isArray(mediaList)) {
      for (let i = 0; i < mediaList.length; i++) {
        const m = mediaList[i];
        const mediaUrl = typeof m === 'object' && m !== null ? (m.url || m.mediaUrl || '') : m;
        const mediaType = typeof m === 'object' && m !== null ? (m.type || m.mediaType || 'image') : 'image';
        const thuTu = typeof m === 'object' && m !== null ? (m.thuTu || i + 1) : i + 1;
        if (mediaUrl) {
          await client.query(
            'INSERT INTO MediaKhachSan (makhachsan, thutu, media_url, media_type) VALUES ($1, $2, $3, $4)',
            [newKs.makhachsan, thuTu, mediaUrl, mediaType]
          );
        }
      }
    }

    // Xác nhận hoàn tất toàn bộ thay đổi trong transaction
    await client.query('COMMIT');
    // Truy vấn lại toàn bộ thông tin chi tiết đã chuẩn hóa của khách sạn vừa tạo
    return getById(newKs.makhachsan);
  } catch (err) {
    // Hoàn tác toàn bộ thao tác nếu xảy ra lỗi
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Luôn giải phóng kết nối trả về pool
    client.release();
  }
};

// Cập nhật thông tin khách sạn và đồng bộ lại các danh sách liên kết (nếu được truyền dưới dạng mảng) trong một transaction
const updateHotel = async (maKhachSan, data, loaiHinhList = null, tienNghiList = null, mediaList = null) => {
  // Lấy kết nối riêng từ pool để chạy transaction
  const client = await pool.connect();
  try {
    // Bắt đầu transaction
    await client.query('BEGIN');

    // Cập nhật thông tin chính của khách sạn theo $12 (makhachsan);
    // dùng COALESCE cho tất cả các cột ($1 -> $11) để giữ nguyên giá trị cũ nếu trường đó không được truyền
    const updateSql = `
      UPDATE KhachSan
      SET madiadiem = COALESCE($1, madiadiem),
          ten = COALESCE($2, ten),
          sosao = COALESCE($3, sosao),
          mota = COALESCE($4, mota),
          vido = COALESCE($5, vido),
          kinhdo = COALESCE($6, kinhdo),
          diachi = COALESCE($7, diachi),
          giathamkhao = COALESCE($8, giathamkhao),
          diemnoibat = COALESCE($9, diemnoibat),
          donvitinh = COALESCE($10, donvitinh),
          booking_url = COALESCE($11, booking_url)
      WHERE makhachsan = $12
      RETURNING *
    `;
    // Hỗ trợ nhận đường dẫn đặt phòng từ cả tên thuộc tính bookingUrl (camelCase) lẫn booking_url (snake_case)
    const bookingUrlVal = data.bookingUrl !== undefined ? data.bookingUrl : (data.booking_url !== undefined ? data.booking_url : null);
    const res = await client.query(updateSql, [
      data.maDiaDiem,
      data.ten,
      data.soSao,
      data.moTa,
      data.viDo,
      data.kinhDo,
      data.diaChi,
      data.giaThamKhao,
      data.diemNoiBat,
      data.donViTinh,
      bookingUrlVal,
      maKhachSan,
    ]);

    // Nếu không tìm thấy khách sạn cần cập nhật thì hoàn tác transaction và trả về null
    if (res.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    // Nếu có truyền mảng loại hình mới thì xóa toàn bộ liên kết cũ và đối chiếu chèn lại danh sách mới
    if (Array.isArray(loaiHinhList)) {
      await client.query('DELETE FROM KhachSan_LoaiHinh WHERE makhachsan = $1', [maKhachSan]);
      for (const lh of loaiHinhList) {
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
          // Tìm mã loại hình hợp lệ theo mã hoặc tên trong bảng LoaiHinhDuLich
          const foundLh = await client.query(
            'SELECT maloaihinh FROM LoaiHinhDuLich WHERE maloaihinh = $1 OR LOWER(ten) = LOWER($1) LIMIT 1',
            [String(maLh).trim()]
          );
          if (foundLh.rows.length > 0) {
            await client.query(
              'INSERT INTO KhachSan_LoaiHinh (makhachsan, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [maKhachSan, foundLh.rows[0].maloaihinh]
            );
          }
        }
      }
    }

    // Nếu có truyền mảng tiện nghi mới thì xóa liên kết cũ và đồng bộ lại từng tiện nghi
    if (Array.isArray(tienNghiList)) {
      await client.query('DELETE FROM KhachSan_TienNghi WHERE makhachsan = $1', [maKhachSan]);
      for (let i = 0; i < tienNghiList.length; i++) {
        const tn = tienNghiList[i];
        // Tách tên/mã tiện nghi, ghi chú, thứ tự hiển thị và icon tùy chỉnh
        const amenityText = (typeof tn === 'string' ? tn : (tn?.ten || tn?.maTienNghi || tn?.matiennghi || tn?.id || '')).trim();
        const ghiChu = typeof tn === 'object' ? (tn?.ghiChu || tn?.ghichu || null) : null;
        const thuTu = typeof tn === 'object' ? (tn?.thuTu || tn?.thutu || i + 1) : i + 1;
        const explicitIcon = typeof tn === 'object' && tn?.icon ? String(tn.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        // Bỏ qua mục rỗng
        if (!amenityText) continue;

        let amenityId = null;
        // Nếu chuỗi có dạng mã TN + số thì dùng trực tiếp làm khóa chính tiện nghi
        if (/^TN\d+$/i.test(amenityText)) {
          amenityId = amenityText.toUpperCase();
          if (explicitIcon) {
            await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
          }
        } else {
          // Tìm tiện nghi theo tên trong bảng TienNghi (không phân biệt hoa thường)
          const findRes = await client.query('SELECT matiennghi FROM TienNghi WHERE LOWER(ten) = LOWER($1)', [amenityText]);
          if (findRes.rows.length > 0) {
            amenityId = findRes.rows[0].matiennghi;
            if (explicitIcon) {
              await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
            }
          } else {
            // Tự động tạo mới tiện nghi trong bảng TienNghi nếu chưa có
            const insertTnRes = await client.query(
              'INSERT INTO TienNghi (ten, icon) VALUES ($1, $2) RETURNING matiennghi',
              [amenityText, icon]
            );
            amenityId = insertTnRes.rows[0].matiennghi;
          }
        }

        // Gắn lại tiện nghi vào bảng KhachSan_TienNghi
        if (amenityId) {
          await client.query(
            'INSERT INTO KhachSan_TienNghi (makhachsan, matiennghi, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (makhachsan, matiennghi) DO NOTHING',
            [maKhachSan, amenityId, thuTu, ghiChu]
          );
        }
      }
    }

    // Nếu có truyền mảng media mới thì xóa toàn bộ media cũ của khách sạn và chèn lại danh sách mới
    if (Array.isArray(mediaList)) {
      await client.query('DELETE FROM MediaKhachSan WHERE makhachsan = $1', [maKhachSan]);
      for (let i = 0; i < mediaList.length; i++) {
        const m = mediaList[i];
        const mediaUrl = typeof m === 'object' && m !== null ? (m.url || m.mediaUrl || m.media_url) : m;
        const mediaType = typeof m === 'object' && m !== null ? (m.type || m.mediaType || 'image') : 'image';
        const thuTu = typeof m === 'object' && m !== null ? (m.thuTu || i + 1) : i + 1;
        if (mediaUrl) {
          await client.query(
            'INSERT INTO MediaKhachSan (makhachsan, thutu, media_url, media_type) VALUES ($1, $2, $3, $4)',
            [maKhachSan, thuTu, mediaUrl, mediaType]
          );
        }
      }
    }

    // Xác nhận lưu toàn bộ cập nhật vào cơ sở dữ liệu
    await client.query('COMMIT');
    // Truy vấn và trả về dữ liệu đầy đủ mới nhất của khách sạn
    return getById(maKhachSan);
  } catch (err) {
    // Hoàn tác mọi thay đổi nếu phát sinh lỗi
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Giải phóng kết nối trả lại cho pool
    client.release();
  }
};

// Xóa một khách sạn theo mã ($1 = maKhachSan), trả về true nếu xóa thành công
const deleteHotel = async (maKhachSan) => {
  const result = await query('DELETE FROM KhachSan WHERE makhachsan = $1 RETURNING makhachsan', [maKhachSan]);
  return result.rows.length > 0;
};

// Kiểm tra trùng tên khách sạn trong cùng một địa danh (không phân biệt hoa thường và bỏ khoảng trắng thừa)
const findByDuplicateNameInLocation = async (ten, maDiaDiem, excludeId = null) => {
  if (!ten || !String(ten).trim() || !maDiaDiem) return null;
  const params = [String(ten).trim(), maDiaDiem];
  let sql = `
    SELECT makhachsan, ten, madiadiem
    FROM KhachSan
    WHERE LOWER(REGEXP_REPLACE(TRIM(ten), '\\s+', ' ', 'g')) = LOWER(REGEXP_REPLACE(TRIM($1), '\\s+', ' ', 'g'))
      AND madiadiem = $2
  `;
  if (excludeId) {
    params.push(excludeId);
    sql += ' AND makhachsan <> $3';
  }
  sql += ' LIMIT 1';
  const result = await query(sql, params);
  return result.rows[0] || null;
};

// Xuất các hàm thao tác dữ liệu khách sạn để controller sử dụng
module.exports = {
  getAllHotels,
  getById,
  findByDuplicateNameInLocation,
  getSuggestedHotels,
  addReview,
  upsertReview,
  updateUserReview,
  deleteUserReview,
  createHotel,
  updateHotel,
  deleteHotel,
};
