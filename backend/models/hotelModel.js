const { pool, query } = require('../config/db');
const { buildHotelMatchScoreSql } = require('../utils/recommendation');

const getAllHotels = async (
  { maDiaDiem = '', maLoaiHinh = '', minPrice = null, maxPrice = null, soSao = null, search = '', sort = '' } = {},
  currentUserId = null
) => {
  const conditions = [];
  const params = [];

  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  const { selectFields } = buildHotelMatchScoreSql(userParamIdx, 'ks');

  if (maDiaDiem) {
    params.push(maDiaDiem);
    conditions.push(`ks.madiadiem = $${params.length}`);
  }

  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(`(LOWER(ks.ten) LIKE $${pIdx} OR LOWER(COALESCE(ks.diachi, '')) LIKE $${pIdx})`);
  }

  if (minPrice !== null && minPrice !== undefined && minPrice !== '' && !isNaN(Number(minPrice))) {
    params.push(parseInt(minPrice, 10));
    conditions.push(`ks.giathamkhao >= $${params.length}`);
  }

  if (maxPrice !== null && maxPrice !== undefined && maxPrice !== '' && !isNaN(Number(maxPrice))) {
    params.push(parseInt(maxPrice, 10));
    conditions.push(`ks.giathamkhao <= $${params.length}`);
  }

  if (soSao !== null && soSao !== undefined && soSao !== '' && !isNaN(Number(soSao))) {
    params.push(parseFloat(soSao));
    conditions.push(`ks.sosao >= $${params.length}`);
  }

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

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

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

  const result = await query(sql, params);
  return result.rows.map((row) => ({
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

const getById = async (maKhachSan, currentUserId = null) => {
  const params = [maKhachSan];
  let userParamIdx = null;
  if (currentUserId) {
    params.push(currentUserId);
    userParamIdx = params.length;
  }

  const { selectFields } = buildHotelMatchScoreSql(userParamIdx, 'ks');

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

  const mainRes = await query(mainSql, params);
  if (mainRes.rows.length === 0) return null;
  const row = mainRes.rows[0];

  const mediaRes = await query(
    'SELECT mamediaks, thutu, media_url, media_type FROM MediaKhachSan WHERE makhachsan = $1 ORDER BY thutu ASC',
    [maKhachSan]
  );

  const amenitiesRes = await query(
    `SELECT tn.matiennghi, tn.ten, tn.icon, kt.ghichu, kt.thutu
     FROM KhachSan_TienNghi kt
     JOIN TienNghi tn ON kt.matiennghi = tn.matiennghi
     WHERE kt.makhachsan = $1
     ORDER BY kt.thutu ASC`,
    [maKhachSan]
  );

  const reviewsRes = await query(
    `SELECT dg.madanhgiaks, dg.manguoidung, u.hoten, u.avatar_url, dg.danhgia, dg.binhluan, dg.created_at
     FROM DanhGiaKhachSan dg
     JOIN NguoiDung u ON dg.manguoidung = u.manguoidung
     WHERE dg.makhachsan = $1 AND dg.trangthai = 'Approved'
     ORDER BY dg.created_at DESC`,
    [maKhachSan]
  );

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
    media: mediaRes.rows.map((m) => ({
      maMedia: m.mamediaks,
      thuTu: m.thutu,
      url: m.media_url,
      type: m.media_type,
    })),
    tienNghi: amenitiesRes.rows.map((a) => ({
      maTienNghi: a.matiennghi,
      ten: a.ten,
      icon: a.icon,
      ghiChu: a.ghichu,
    })),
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

const getSuggestedHotels = async (maDiaDiem, currentUserId = null, limit = 6) => {
  return getAllHotels({ maDiaDiem }, currentUserId).then((list) => list.slice(0, limit));
};

const addReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan) => {
  const insertSql = `
    INSERT INTO DanhGiaKhachSan (manguoidung, makhachsan, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, 'Approved')
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maKhachSan, danhGia, binhLuan]);
  return res.rows[0];
};

const upsertReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan) => {
  const checkSql = 'SELECT madanhgiaks FROM DanhGiaKhachSan WHERE manguoidung = $1 AND makhachsan = $2';
  const checkRes = await query(checkSql, [maNguoiDung, maKhachSan]);

  if (checkRes.rows.length > 0) {
    const updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = 'Approved', created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $3 AND makhachsan = $4
      RETURNING *
    `;
    const res = await query(updateSql, [danhGia, binhLuan, maNguoiDung, maKhachSan]);
    return res.rows[0];
  }

  const insertSql = `
    INSERT INTO DanhGiaKhachSan (manguoidung, makhachsan, danhgia, binhluan, trangthai)
    VALUES ($1, $2, $3, $4, 'Approved')
    RETURNING *
  `;
  const res = await query(insertSql, [maNguoiDung, maKhachSan, danhGia, binhLuan]);
  return res.rows[0];
};

const updateUserReview = async (maNguoiDung, maKhachSan, danhGia, binhLuan, maDanhGia = null) => {
  let updateSql;
  let params;
  if (maDanhGia) {
    updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = 'Approved', created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $3 AND madanhgiaks = $4
      RETURNING *
    `;
    params = [danhGia, binhLuan, maNguoiDung, maDanhGia];
  } else {
    updateSql = `
      UPDATE DanhGiaKhachSan
      SET danhgia = $1, binhluan = $2, trangthai = 'Approved', created_at = CURRENT_TIMESTAMP
      WHERE manguoidung = $3 AND makhachsan = $4
      RETURNING *
    `;
    params = [danhGia, binhLuan, maNguoiDung, maKhachSan];
  }
  const res = await query(updateSql, params);
  return res.rows[0] || null;
};

const deleteUserReview = async (maNguoiDung, maKhachSan, maDanhGia = null) => {
  let deleteSql;
  let params;
  if (maDanhGia) {
    deleteSql = 'DELETE FROM DanhGiaKhachSan WHERE manguoidung = $1 AND madanhgiaks = $2 RETURNING *';
    params = [maNguoiDung, maDanhGia];
  } else {
    deleteSql = 'DELETE FROM DanhGiaKhachSan WHERE manguoidung = $1 AND makhachsan = $2 RETURNING *';
    params = [maNguoiDung, maKhachSan];
  }
  const res = await query(deleteSql, params);
  return res.rows[0] || null;
};

const createHotel = async (data, loaiHinhList = [], tienNghiList = [], mediaList = []) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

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

    const newKs = res.rows[0];

    if (Array.isArray(loaiHinhList)) {
      for (const lh of loaiHinhList) {
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
          const foundLh = await client.query(
            'SELECT maloaihinh FROM LoaiHinhDuLich WHERE maloaihinh = $1 OR LOWER(ten) = LOWER($1) LIMIT 1',
            [String(maLh).trim()]
          );
          if (foundLh.rows.length > 0) {
            await client.query(
              'INSERT INTO KhachSan_LoaiHinh (makhachsan, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
              [newKs.makhachsan, foundLh.rows[0].maloaihinh]
            );
          }
        }
      }
    }

    if (Array.isArray(tienNghiList)) {
      for (let i = 0; i < tienNghiList.length; i++) {
        const tn = tienNghiList[i];
        const amenityText = (typeof tn === 'string' ? tn : (tn?.ten || tn?.maTienNghi || tn?.matiennghi || tn?.id || '')).trim();
        const ghiChu = typeof tn === 'object' ? (tn?.ghiChu || tn?.ghichu || null) : null;
        const thuTu = typeof tn === 'object' ? (tn?.thuTu || tn?.thutu || i + 1) : i + 1;
        const explicitIcon = typeof tn === 'object' && tn?.icon ? String(tn.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        if (!amenityText) continue;

        let amenityId = null;
        if (/^TN\d+$/i.test(amenityText)) {
          amenityId = amenityText.toUpperCase();
          if (explicitIcon) {
            await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
          }
        } else {
          const findRes = await client.query('SELECT matiennghi FROM TienNghi WHERE LOWER(ten) = LOWER($1)', [amenityText]);
          if (findRes.rows.length > 0) {
            amenityId = findRes.rows[0].matiennghi;
            if (explicitIcon) {
              await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
            }
          } else {
            const insertTnRes = await client.query(
              'INSERT INTO TienNghi (ten, icon) VALUES ($1, $2) RETURNING matiennghi',
              [amenityText, icon]
            );
            amenityId = insertTnRes.rows[0].matiennghi;
          }
        }

        if (amenityId) {
          await client.query(
            'INSERT INTO KhachSan_TienNghi (makhachsan, matiennghi, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (makhachsan, matiennghi) DO NOTHING',
            [newKs.makhachsan, amenityId, thuTu, ghiChu]
          );
        }
      }
    }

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

    await client.query('COMMIT');
    return getById(newKs.makhachsan);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const updateHotel = async (maKhachSan, data, loaiHinhList = null, tienNghiList = null, mediaList = null) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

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

    if (res.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    if (Array.isArray(loaiHinhList)) {
      await client.query('DELETE FROM KhachSan_LoaiHinh WHERE makhachsan = $1', [maKhachSan]);
      for (const lh of loaiHinhList) {
        const maLh = typeof lh === 'object' && lh !== null ? (lh.maLoaiHinh || lh.maloaihinh || lh.id) : lh;
        if (maLh) {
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

    if (Array.isArray(tienNghiList)) {
      await client.query('DELETE FROM KhachSan_TienNghi WHERE makhachsan = $1', [maKhachSan]);
      for (let i = 0; i < tienNghiList.length; i++) {
        const tn = tienNghiList[i];
        const amenityText = (typeof tn === 'string' ? tn : (tn?.ten || tn?.maTienNghi || tn?.matiennghi || tn?.id || '')).trim();
        const ghiChu = typeof tn === 'object' ? (tn?.ghiChu || tn?.ghichu || null) : null;
        const thuTu = typeof tn === 'object' ? (tn?.thuTu || tn?.thutu || i + 1) : i + 1;
        const explicitIcon = typeof tn === 'object' && tn?.icon ? String(tn.icon).trim() : null;
        const icon = explicitIcon || 'sparkles';

        if (!amenityText) continue;

        let amenityId = null;
        if (/^TN\d+$/i.test(amenityText)) {
          amenityId = amenityText.toUpperCase();
          if (explicitIcon) {
            await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
          }
        } else {
          const findRes = await client.query('SELECT matiennghi FROM TienNghi WHERE LOWER(ten) = LOWER($1)', [amenityText]);
          if (findRes.rows.length > 0) {
            amenityId = findRes.rows[0].matiennghi;
            if (explicitIcon) {
              await client.query('UPDATE TienNghi SET icon = $1 WHERE matiennghi = $2', [explicitIcon, amenityId]);
            }
          } else {
            const insertTnRes = await client.query(
              'INSERT INTO TienNghi (ten, icon) VALUES ($1, $2) RETURNING matiennghi',
              [amenityText, icon]
            );
            amenityId = insertTnRes.rows[0].matiennghi;
          }
        }

        if (amenityId) {
          await client.query(
            'INSERT INTO KhachSan_TienNghi (makhachsan, matiennghi, thutu, ghichu) VALUES ($1, $2, $3, $4) ON CONFLICT (makhachsan, matiennghi) DO NOTHING',
            [maKhachSan, amenityId, thuTu, ghiChu]
          );
        }
      }
    }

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

    await client.query('COMMIT');
    return getById(maKhachSan);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const deleteHotel = async (maKhachSan) => {
  const result = await query('DELETE FROM KhachSan WHERE makhachsan = $1 RETURNING makhachsan', [maKhachSan]);
  return result.rows.length > 0;
};

module.exports = {
  getAllHotels,
  getById,
  getSuggestedHotels,
  addReview,
  upsertReview,
  updateUserReview,
  deleteUserReview,
  createHotel,
  updateHotel,
  deleteHotel,
};

