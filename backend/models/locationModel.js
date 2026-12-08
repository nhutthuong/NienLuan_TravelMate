// Nhập pool kết nối (dùng cho transaction) và hàm query (dùng cho truy vấn đơn) từ cấu hình DB
const { pool, query } = require('../config/db');
// Nhập tiện ích tạo biểu thức SQL tính điểm mức độ phù hợp địa điểm theo sở thích người dùng
const { buildLocationMatchScoreSql } = require('../utils/recommendation');

// Lấy danh sách toàn bộ địa điểm du lịch, hỗ trợ tìm kiếm theo tên/tỉnh thành, lọc theo loại hình và cá nhân hóa thứ tự theo người dùng
const getAllLocations = async ({ search = '', maLoaiHinh = '' } = {}, currentUserId = null) => {
  // Mảng lưu các điều kiện WHERE và mảng tham số truyền vào truy vấn
  const conditions = [];
  const params = [];

  // Nếu người dùng đã đăng nhập, đưa mã người dùng vào params để tính điểm phù hợp (match_score)
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Sinh đoạn SQL tính match_score và danh sách loại hình trùng khớp sở thích người dùng
  const { selectFields } = buildLocationMatchScoreSql(userParamIdx);

  // Lọc theo từ khóa tìm kiếm không phân biệt hoa thường trên tên địa điểm hoặc tỉnh thành
  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(`(LOWER(d.ten) LIKE $${pIdx} OR LOWER(d.tinhthanh) LIKE $${pIdx})`);
  }

  // Lọc theo một hoặc nhiều mã loại hình du lịch (truyền dạng chuỗi ngăn cách bởi dấu phẩy)
  if (maLoaiHinh) {
    const categories = maLoaiHinh.split(',').map((c) => c.trim()).filter(Boolean);
    if (categories.length > 0) {
      params.push(categories);
      const pIdx = params.length;
      // Chỉ giữ lại các địa điểm có ít nhất một loại hình nằm trong mảng categories
      conditions.push(`
        EXISTS (
          SELECT 1 FROM DiaDiem_LoaiHinh dl2 
          WHERE dl2.madiadiem = d.madiadiem AND dl2.maloaihinh = ANY($${pIdx})
        )
      `);
    }
  }

  // Ghép các điều kiện lọc thành mệnh đề WHERE hoàn chỉnh
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Truy vấn danh sách địa điểm kèm mảng tên/mã loại hình, tổng số khách sạn, tổng số điểm tham quan và điểm gợi ý;
  // nếu có người dùng đăng nhập thì ưu tiên sắp xếp theo match_score giảm dần rồi mới đến mã địa điểm tăng dần
  const sql = `
    SELECT 
      d.madiadiem,
      d.ten,
      d.tinhthanh,
      d.danhhieu,
      d.mota,
      d.vido,
      d.kinhdo,
      d.quymo,
      d.thoidiemlytuong,
      d.anh_url,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT lh.maloaihinh) FILTER (WHERE lh.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      (SELECT COUNT(*)::INT FROM KhachSan WHERE madiadiem = d.madiadiem) AS total_hotels,
      (SELECT COUNT(*)::INT FROM DiemThamQuan WHERE madiadiem = d.madiadiem) AS total_attractions,
      ${selectFields}
    FROM DiaDiem d
    LEFT JOIN DiaDiem_LoaiHinh dl ON d.madiadiem = dl.madiadiem
    LEFT JOIN LoaiHinhDuLich lh ON dl.maloaihinh = lh.maloaihinh
    ${whereClause}
    GROUP BY d.madiadiem
    ORDER BY ${userParamIdx ? 'match_score DESC,' : ''} d.madiadiem ASC
  `;

  const result = await query(sql, params);
  // Chuẩn hóa từng dòng kết quả sang camelCase, ép kiểu tọa độ sang số thực và matchScore sang số nguyên
  return result.rows.map((row) => ({
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    tinhThanh: row.tinhthanh,
    danhHieu: row.danhhieu,
    moTa: row.mota,
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    quyMo: row.quymo,
    thoiDiemLyTuong: row.thoidiemlytuong,
    anhUrl: row.anh_url,
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh,
    totalHotels: row.total_hotels,
    totalAttractions: row.total_attractions,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
  }));
};

// Lấy thông tin chi tiết một địa điểm theo mã ($1), kèm trạng thái yêu thích và điểm phù hợp nếu có currentUserId
const getById = async (maDiaDiem, currentUserId = null) => {
  // Tham số $1 luôn là maDiaDiem; nếu có currentUserId thì thêm vào làm $2
  const params = [maDiaDiem];
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  // Sinh đoạn SQL tính điểm phù hợp theo sở thích người dùng hiện tại
  const { selectFields } = buildLocationMatchScoreSql(userParamIdx);

  // Truy vấn chi tiết địa điểm, gom nhóm loại hình, kiểm tra trạng thái yêu thích (is_favorited) và tính match_score
  const sql = `
    SELECT 
      d.madiadiem,
      d.ten,
      d.tinhthanh,
      d.danhhieu,
      d.mota,
      d.vido,
      d.kinhdo,
      d.quymo,
      d.thoidiemlytuong,
      d.anh_url,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      COALESCE(ARRAY_AGG(DISTINCT lh.maloaihinh) FILTER (WHERE lh.maloaihinh IS NOT NULL), ARRAY[]::VARCHAR[]) AS ma_loai_hinh,
      ${userParamIdx ? `EXISTS (SELECT 1 FROM YeuThich yt WHERE yt.manguoidung = $${userParamIdx} AND yt.madiadiem = d.madiadiem) AS is_favorited,` : 'FALSE AS is_favorited,'}
      ${selectFields}
    FROM DiaDiem d
    LEFT JOIN DiaDiem_LoaiHinh dl ON d.madiadiem = dl.madiadiem
    LEFT JOIN LoaiHinhDuLich lh ON dl.maloaihinh = lh.maloaihinh
    WHERE d.madiadiem = $1
    GROUP BY d.madiadiem
  `;

  const result = await query(sql, params);
  // Trả về null nếu không tồn tại địa điểm khớp mã
  if (result.rows.length === 0) return null;

  // Chuẩn hóa dòng kết quả duy nhất sang định dạng camelCase
  const row = result.rows[0];
  return {
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    tinhThanh: row.tinhthanh,
    danhHieu: row.danhhieu,
    moTa: row.mota,
    viDo: row.vido !== null && row.vido !== undefined ? parseFloat(row.vido) : null,
    kinhDo: row.kinhdo !== null && row.kinhdo !== undefined ? parseFloat(row.kinhdo) : null,
    quyMo: row.quymo,
    thoiDiemLyTuong: row.thoidiemlytuong,
    anhUrl: row.anh_url,
    loaiHinh: row.loai_hinh,
    maLoaiHinh: row.ma_loai_hinh,
    isFavorited: row.is_favorited,
    matchScore: parseInt(row.match_score || 0, 10),
    matchedLoaiHinh: row.matched_loai_hinh || [],
  };
};

// Lấy nhanh thông tin cơ bản của nhiều địa điểm cùng lúc theo mảng mã địa điểm ($1)
const getMultipleByIds = async (ids = []) => {
  // Nếu danh sách mã rỗng hoặc không phải mảng thì trả về mảng rỗng ngay, tránh truy vấn thừa
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const sql = `
    SELECT madiadiem, ten, tinhthanh, danhhieu, anh_url
    FROM DiaDiem
    WHERE madiadiem = ANY($1)
  `;
  const res = await query(sql, [ids]);
  // Chuẩn hóa danh sách kết quả sang camelCase
  return res.rows.map((row) => ({
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    tinhThanh: row.tinhthanh,
    danhHieu: row.danhhieu,
    anhUrl: row.anh_url,
  }));
};

// Tìm các địa điểm liên quan có chung loại hình du lịch với địa điểm hiện tại ($1), giới hạn số lượng ($2)
const getRelatedLocations = async (maDiaDiem, limit = 6) => {
  // Lọc các địa điểm khác $1 có ít nhất một loại hình trùng với $1,
  // đếm số loại hình trùng nhau (shared_categories) và sắp xếp giảm dần theo mức độ tương đồng
  const sql = `
    SELECT 
      d.madiadiem,
      d.ten,
      d.tinhthanh,
      d.danhhieu,
      d.anh_url,
      COUNT(dl.maloaihinh) AS shared_categories,
      ARRAY_AGG(lh.ten) AS loai_hinh
    FROM DiaDiem d
    JOIN DiaDiem_LoaiHinh dl ON d.madiadiem = dl.madiadiem
    JOIN LoaiHinhDuLich lh ON dl.maloaihinh = lh.maloaihinh
    WHERE dl.maloaihinh IN (
      SELECT maloaihinh FROM DiaDiem_LoaiHinh WHERE madiadiem = $1
    )
    AND d.madiadiem <> $1
    GROUP BY d.madiadiem
    ORDER BY shared_categories DESC, d.madiadiem ASC
    LIMIT $2
  `;
  const result = await query(sql, [maDiaDiem, limit]);
  // Chuẩn hóa danh sách địa điểm liên quan và ép kiểu số lượng loại hình trùng khớp sang số nguyên
  return result.rows.map((row) => ({
    maDiaDiem: row.madiadiem,
    ten: row.ten,
    tinhThanh: row.tinhthanh,
    danhHieu: row.danhhieu,
    anhUrl: row.anh_url,
    sharedCategories: parseInt(row.shared_categories, 10),
    loaiHinh: row.loai_hinh,
  }));
};

// Lấy toàn bộ danh mục loại hình du lịch sắp xếp tăng dần theo mã
const getAllCategories = async () => {
  const result = await query('SELECT maloaihinh, ten, mota FROM LoaiHinhDuLich ORDER BY maloaihinh ASC');
  return result.rows.map((r) => ({
    maLoaiHinh: r.maloaihinh,
    ten: r.ten,
    moTa: r.mota,
  }));
};

// Lấy toàn bộ danh mục tiện nghi khách sạn sắp xếp tăng dần theo mã
const getAllAmenities = async () => {
  const result = await query('SELECT matiennghi, ten, icon FROM TienNghi ORDER BY matiennghi ASC');
  return result.rows.map((r) => ({
    maTienNghi: r.matiennghi,
    ten: r.ten,
    icon: r.icon,
  }));
};

// Lấy toàn bộ danh mục hoạt động điểm tham quan sắp xếp tăng dần theo mã
const getAllActivities = async () => {
  const result = await query('SELECT mahoatdong, ten, icon FROM HoatDong ORDER BY mahoatdong ASC');
  return result.rows.map((r) => ({
    maHoatDong: r.mahoatdong,
    ten: r.ten,
    icon: r.icon,
  }));
};

// Tạo mới một địa điểm du lịch kèm danh sách loại hình liên kết trong cùng một transaction để đảm bảo toàn vẹn dữ liệu
const createLocation = async (data, maLoaiHinhList = []) => {
  // Mượn riêng một client từ pool để quản lý transaction BEGIN / COMMIT / ROLLBACK
  const client = await pool.connect();
  try {
    // Bắt đầu giao dịch
    await client.query('BEGIN');

    // Đồng bộ sequence seq_dia_diem với số thứ tự mã lớn nhất hiện có (tối thiểu là 10)
    // để đảm bảo mã tự động sinh tiếp theo từ DD0011 trở đi không bị trùng lặp
    try {
      await client.query("SELECT setval('seq_dia_diem', GREATEST((SELECT COALESCE(MAX(SUBSTRING(madiadiem FROM 3)::INTEGER), 0) FROM diadiem WHERE madiadiem ~ '^DD[0-9]+$'), 10))");
    } catch (seqErr) {
      // Nếu không đồng bộ được sequence thì chỉ cảnh báo, vẫn tiếp tục thử chèn dữ liệu
      console.warn('[createLocation] Không thể đồng bộ seq_dia_diem:', seqErr.message);
    }

    // Chuẩn hóa vĩ độ và kinh độ sang số thực; nếu bỏ trống thì lưu null
    const viDo = (data.viDo !== undefined && data.viDo !== '' && data.viDo !== null) ? parseFloat(data.viDo) : null;
    const kinhDo = (data.kinhDo !== undefined && data.kinhDo !== '' && data.kinhDo !== null) ? parseFloat(data.kinhDo) : null;

    // Chèn bản ghi địa điểm mới ($1..$9 tương ứng tên, tỉnh thành, danh hiệu, mô tả, vĩ độ, kinh độ, quy mô, thời điểm lý tưởng, ảnh)
    const insertSql = `
      INSERT INTO DiaDiem (ten, tinhthanh, danhhieu, mota, vido, kinhdo, quymo, thoidiemlytuong, anh_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const res = await client.query(insertSql, [
      data.ten,
      data.tinhThanh,
      data.danhHieu || null,
      data.moTa || null,
      viDo,
      kinhDo,
      data.quyMo || null,
      data.thoiDiemLyTuong || null,
      data.anhUrl,
    ]);

    // Bản ghi địa điểm vừa tạo (đã có mã madiadiem sinh tự động từ DB)
    const newLoc = res.rows[0];

    // Nếu có truyền danh sách loại hình thì gắn từng loại hình hợp lệ vào bảng trung gian DiaDiem_LoaiHinh
    if (Array.isArray(maLoaiHinhList) && maLoaiHinhList.length > 0) {
      for (const lh of maLoaiHinhList) {
        // Hỗ trợ đầu vào là chuỗi mã/tên trực tiếp hoặc đối tượng chứa trường maLoaiHinh/maloaihinh/id
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
          // Tra cứu mã loại hình chuẩn theo mã hoặc tên (không phân biệt hoa thường)
          const foundLh = await client.query(
            'SELECT maloaihinh FROM LoaiHinhDuLich WHERE maloaihinh = $1 OR LOWER(ten) = LOWER($1) LIMIT 1',
            [String(maLh).trim()]
          );
          if (foundLh.rows.length > 0) {
            // Chèn liên kết địa điểm - loại hình, bỏ qua nếu đã tồn tại để tránh lỗi trùng khóa chính
            await client.query(
              'INSERT INTO DiaDiem_LoaiHinh (madiadiem, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [newLoc.madiadiem, foundLh.rows[0].maloaihinh]
            );
          }
        }
      }
    }

    // Xác nhận hoàn tất giao dịch và truy vấn lại đầy đủ thông tin địa điểm vừa tạo
    await client.query('COMMIT');
    return getById(newLoc.madiadiem);
  } catch (err) {
    // Hoàn tác toàn bộ thay đổi nếu có bất kỳ lỗi nào xảy ra trong transaction
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Luôn trả kết nối về lại pool để tránh rò rỉ kết nối
    client.release();
  }
};

// Cập nhật thông tin địa điểm và tùy chọn đồng bộ lại danh sách loại hình du lịch trong một transaction
const updateLocation = async (maDiaDiem, data, maLoaiHinhList = null) => {
  const client = await pool.connect();
  try {
    // Bắt đầu giao dịch cập nhật
    await client.query('BEGIN');

    // Chuẩn hóa tọa độ đầu vào sang số thực hoặc null nếu rỗng
    const viDo = (data.viDo !== undefined && data.viDo !== '' && data.viDo !== null) ? parseFloat(data.viDo) : null;
    const kinhDo = (data.kinhDo !== undefined && data.kinhDo !== '' && data.kinhDo !== null) ? parseFloat(data.kinhDo) : null;

    // Cập nhật thông tin bảng DiaDiem theo mã $10; dùng COALESCE cho ten ($1), tinhthanh ($2) và anh_url ($9)
    // để giữ nguyên giá trị cũ nếu không truyền mới
    const updateSql = `
      UPDATE DiaDiem
      SET ten = COALESCE($1, ten),
          tinhthanh = COALESCE($2, tinhthanh),
          danhhieu = $3,
          mota = $4,
          vido = $5,
          kinhdo = $6,
          quymo = $7,
          thoidiemlytuong = $8,
          anh_url = COALESCE($9, anh_url)
      WHERE madiadiem = $10
      RETURNING *
    `;
    const res = await client.query(updateSql, [
      data.ten !== undefined ? data.ten : null,
      data.tinhThanh !== undefined ? data.tinhThanh : null,
      data.danhHieu !== undefined ? data.danhHieu : null,
      data.moTa !== undefined ? data.moTa : null,
      viDo,
      kinhDo,
      data.quyMo !== undefined ? data.quyMo : null,
      data.thoiDiemLyTuong !== undefined ? data.thoiDiemLyTuong : null,
      data.anhUrl !== undefined ? data.anhUrl : null,
      maDiaDiem,
    ]);

    // Nếu không tìm thấy địa điểm cần cập nhật thì hoàn tác transaction và trả về null
    if (res.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    // Nếu maLoaiHinhList được truyền dưới dạng mảng, xóa toàn bộ liên kết loại hình cũ rồi chèn lại danh sách mới
    if (Array.isArray(maLoaiHinhList)) {
      await client.query('DELETE FROM DiaDiem_LoaiHinh WHERE madiadiem = $1', [maDiaDiem]);
      for (const lh of maLoaiHinhList) {
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
          const foundLh = await client.query(
            'SELECT maloaihinh FROM LoaiHinhDuLich WHERE maloaihinh = $1 OR LOWER(ten) = LOWER($1) LIMIT 1',
            [String(maLh).trim()]
          );
          if (foundLh.rows.length > 0) {
            await client.query(
              'INSERT INTO DiaDiem_LoaiHinh (madiadiem, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [maDiaDiem, foundLh.rows[0].maloaihinh]
            );
          }
        }
      }
    }

    // Xác nhận hoàn tất transaction và trả về dữ liệu địa điểm mới nhất
    await client.query('COMMIT');
    return getById(maDiaDiem);
  } catch (err) {
    // Hoàn tác toàn bộ thao tác nếu phát sinh lỗi
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Giải phóng kết nối về lại pool
    client.release();
  }
};

// Xóa một địa điểm theo mã ($1), bảo vệ 10 địa điểm gốc gắn với mô hình nhận diện AI
const deleteLocation = async (maDiaDiem) => {
  // Chặn xóa các địa điểm gắn liền với mô hình AI (DD0001 đến DD0010) để tránh sai lệch ánh xạ nhãn AI
  const protectedIds = [
    'DD0001', 'DD0002', 'DD0003', 'DD0004', 'DD0005',
    'DD0006', 'DD0007', 'DD0008', 'DD0009', 'DD0010'
  ];
  if (protectedIds.includes(maDiaDiem)) {
    const error = new Error('Khong the xoa dia diem gan voi mo hinh AI');
    // Gắn mã HTTP 409 Conflict để controller trả đúng mã lỗi xung đột nghiệp vụ
    error.statusCode = 409;
    throw error;
  }

  // Thực hiện xóa địa điểm khỏi DB và trả về true nếu có bản ghi bị xóa
  const result = await query('DELETE FROM DiaDiem WHERE madiadiem = $1 RETURNING madiadiem', [maDiaDiem]);
  return result.rows.length > 0;
};

// Tạo mới một tiện nghi khách sạn ($1: tên tiện nghi, $2: tên biểu tượng mặc định 'check')
const createAmenity = async ({ ten, icon = 'check' }) => {
  const result = await query(
    'INSERT INTO TienNghi (ten, icon) VALUES ($1, $2) RETURNING matiennghi, ten, icon',
    [ten, icon]
  );
  return result.rows[0];
};

// Cập nhật thông tin tiện nghi theo mã ($3), giữ nguyên giá trị cũ nếu $1 (ten) hoặc $2 (icon) là null/undefined
const updateAmenity = async (maTienNghi, { ten, icon }) => {
  const result = await query(
    'UPDATE TienNghi SET ten = COALESCE($1, ten), icon = COALESCE($2, icon) WHERE matiennghi = $3 RETURNING matiennghi, ten, icon',
    [ten, icon, maTienNghi]
  );
  return result.rows[0] || null;
};

// Xóa tiện nghi theo mã ($1), trả về true nếu xóa thành công
const deleteAmenity = async (maTienNghi) => {
  const result = await query('DELETE FROM TienNghi WHERE matiennghi = $1 RETURNING matiennghi', [maTienNghi]);
  return result.rows.length > 0;
};

// Tạo mới một hoạt động trải nghiệm ($1: tên hoạt động, $2: tên biểu tượng mặc định 'sparkles')
const createActivity = async ({ ten, icon = 'sparkles' }) => {
  const result = await query(
    'INSERT INTO HoatDong (ten, icon) VALUES ($1, $2) RETURNING mahoatdong, ten, icon',
    [ten, icon]
  );
  return result.rows[0];
};

// Cập nhật thông tin hoạt động theo mã ($3), dùng COALESCE để chỉ ghi đè các trường có truyền dữ liệu
const updateActivity = async (maHoatDong, { ten, icon }) => {
  const result = await query(
    'UPDATE HoatDong SET ten = COALESCE($1, ten), icon = COALESCE($2, icon) WHERE mahoatdong = $3 RETURNING mahoatdong, ten, icon',
    [ten, icon, maHoatDong]
  );
  return result.rows[0] || null;
};

// Xóa hoạt động theo mã ($1), trả về true nếu có bản ghi bị xóa
const deleteActivity = async (maHoatDong) => {
  const result = await query('DELETE FROM HoatDong WHERE mahoatdong = $1 RETURNING mahoatdong', [maHoatDong]);
  return result.rows.length > 0;
};

// Kiểm tra trùng tên địa điểm (không phân biệt hoa thường và bỏ khoảng trắng thừa), có thể loại trừ một mã khi cập nhật
const findByDuplicateName = async (ten, excludeId = null) => {
  if (!ten || !String(ten).trim()) return null;
  const params = [String(ten).trim()];
  let sql = `
    SELECT madiadiem, ten
    FROM DiaDiem
    WHERE LOWER(REGEXP_REPLACE(TRIM(ten), '\\s+', ' ', 'g')) = LOWER(REGEXP_REPLACE(TRIM($1), '\\s+', ' ', 'g'))
  `;
  if (excludeId) {
    params.push(excludeId);
    sql += ' AND madiadiem <> $2';
  }
  sql += ' LIMIT 1';
  const result = await query(sql, params);
  return result.rows[0] || null;
};

// Xuất toàn bộ các hàm model quản lý địa điểm, loại hình, tiện nghi và hoạt động
module.exports = {
  getAllLocations,
  getById,
  findByDuplicateName,
  getMultipleByIds,
  getRelatedLocations,
  getAllCategories,
  getAllAmenities,
  getAllActivities,
  createLocation,
  updateLocation,
  deleteLocation,
  createAmenity,
  updateAmenity,
  deleteAmenity,
  createActivity,
  updateActivity,
  deleteActivity,
};
