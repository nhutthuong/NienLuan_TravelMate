// Thư viện xử lý đường dẫn tệp tin theo chuẩn hệ điều hành
const path = require('path');
// Thư viện thao tác hệ thống tệp tin (kiểm tra tồn tại, đọc thư mục, xóa ảnh)
const fs = require('fs');
// Hàm thực thi truy vấn PostgreSQL dùng chung từ cấu hình cơ sở dữ liệu
const { query } = require('../config/db');

// Đường dẫn tuyệt đối tới thư mục lưu ảnh người dùng tải lên khi tìm kiếm AI
const historyDir = path.join(__dirname, '../uploads/history');

// ================= 1. YÊU THÍCH (WISHLIST) =================

// Lấy toàn bộ danh sách yêu thích của một người dùng, phân tách theo 3 nhóm: địa điểm, điểm tham quan và khách sạn
const getWishlist = async (maNguoiDung) => {
  // Truy vấn các địa điểm du lịch người dùng đã lưu yêu thích (tham số $1: maNguoiDung),
  // gom nhóm danh sách loại hình du lịch bằng ARRAY_AGG và sắp xếp mới nhất trước
  const locationsSql = `
    SELECT 
      y.mayeuthich, 
      d.madiadiem, 
      d.ten, 
      d.tinhthanh, 
      d.danhhieu, 
      d.mota,
      d.anh_url, 
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      y.created_at
    FROM YeuThich y
    JOIN DiaDiem d ON y.madiadiem = d.madiadiem
    LEFT JOIN DiaDiem_LoaiHinh dl ON d.madiadiem = dl.madiadiem
    LEFT JOIN LoaiHinhDuLich lh ON dl.maloaihinh = lh.maloaihinh
    WHERE y.manguoidung = $1
    GROUP BY y.mayeuthich, d.madiadiem, d.ten, d.tinhthanh, d.danhhieu, d.mota, d.anh_url, y.created_at
    ORDER BY y.created_at DESC
  `;
  // Truy vấn các điểm tham quan người dùng đã lưu yêu thích (tham số $1: maNguoiDung),
  // kèm truy vấn con lấy ảnh đại diện đầu tiên (mặc định '/images/cau_vang.jpg'),
  // điểm đánh giá trung bình đã duyệt (mặc định 5.0), tổng số đánh giá và mảng loại hình
  const attractionsSql = `
    SELECT 
      y.mayeuthich, 
      tq.madiemtq, 
      tq.madiadiem,
      tq.ten, 
      tq.diachi, 
      tq.mota,
      tq.diemnoibat,
      tq.giave,
      tq.giomocua,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      COALESCE(
        (SELECT media_url FROM MediaDiemThamQuan WHERE madiemtq = tq.madiemtq AND media_type = 'image' ORDER BY thutu ASC LIMIT 1),
        '/images/cau_vang.jpg'
      ) AS anh_dai_dien,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        5.0
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaDiemTQ WHERE madiemtq = tq.madiemtq AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      y.created_at
    FROM YeuThich y
    JOIN DiemThamQuan tq ON y.madiemtq = tq.madiemtq
    JOIN DiaDiem d ON tq.madiadiem = d.madiadiem
    LEFT JOIN DiemThamQuan_LoaiHinh tl ON tq.madiemtq = tl.madiemtq
    LEFT JOIN LoaiHinhDuLich lh ON tl.maloaihinh = lh.maloaihinh
    WHERE y.manguoidung = $1
    GROUP BY y.mayeuthich, tq.madiemtq, tq.madiemtq, tq.madiadiem, tq.ten, tq.diachi, tq.mota, tq.diemnoibat, tq.giave, tq.giomocua, d.ten, d.tinhthanh, y.created_at
    ORDER BY y.created_at DESC
  `;
  // Truy vấn các khách sạn người dùng đã lưu yêu thích (tham số $1: maNguoiDung),
  // kèm truy vấn con lấy ảnh đại diện (mặc định '/images/vinh_ha_long.jpg'),
  // điểm đánh giá trung bình đã duyệt (mặc định lấy theo số sao), số lượt đánh giá, mảng tiện nghi và loại hình
  const hotelsSql = `
    SELECT 
      y.mayeuthich, 
      ks.makhachsan, 
      ks.madiadiem,
      ks.ten, 
      ks.sosao, 
      ks.diachi,
      ks.mota,
      ks.giathamkhao,
      ks.diemnoibat,
      ks.donvitinh,
      ks.booking_url,
      d.ten AS ten_dia_diem,
      d.tinhthanh,
      COALESCE(
        (SELECT media_url FROM MediaKhachSan WHERE makhachsan = ks.makhachsan AND media_type = 'image' ORDER BY thutu ASC LIMIT 1),
        '/images/vinh_ha_long.jpg'
      ) AS anh_dai_dien,
      COALESCE(
        (SELECT ROUND(AVG(danhgia), 1) FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        ks.sosao
      ) AS diem_danh_gia,
      COALESCE(
        (SELECT COUNT(*)::INT FROM DanhGiaKhachSan WHERE makhachsan = ks.makhachsan AND trangthai = 'Approved'),
        0
      ) AS so_danh_gia,
      COALESCE(
        (
          SELECT ARRAY_AGG(tn.ten ORDER BY kt.thutu ASC)
          FROM KhachSan_TienNghi kt
          JOIN TienNghi tn ON kt.matiennghi = tn.matiennghi
          WHERE kt.makhachsan = ks.makhachsan
        ), ARRAY[]::VARCHAR[]
      ) AS tien_nghi,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      y.created_at
    FROM YeuThich y
    JOIN KhachSan ks ON y.makhachsan = ks.makhachsan
    JOIN DiaDiem d ON ks.madiadiem = d.madiadiem
    LEFT JOIN KhachSan_LoaiHinh kl ON ks.makhachsan = kl.makhachsan
    LEFT JOIN LoaiHinhDuLich lh ON kl.maloaihinh = lh.maloaihinh
    WHERE y.manguoidung = $1
    GROUP BY y.mayeuthich, ks.makhachsan, ks.madiadiem, ks.ten, ks.sosao, ks.diachi, ks.mota, ks.giathamkhao, ks.diemnoibat, ks.donvitinh, ks.booking_url, d.ten, d.tinhthanh, y.created_at
    ORDER BY y.created_at DESC
  `;

  // Chạy song song cả 3 câu truy vấn để tối ưu thời gian phản hồi
  const [locsRes, attsRes, hotelsRes] = await Promise.all([
    query(locationsSql, [maNguoiDung]),
    query(attractionsSql, [maNguoiDung]),
    query(hotelsSql, [maNguoiDung]),
  ]);

  // Chuẩn hóa dữ liệu trả về từ snake_case của PostgreSQL sang camelCase cho tầng API/Frontend,
  // đồng thời ép kiểu số thực/số nguyên và gắn cờ isFavorited = true cho mọi bản ghi
  return {
    locations: locsRes.rows.map((r) => ({
      maYeuThich: r.mayeuthich,
      maDiaDiem: r.madiadiem,
      ten: r.ten,
      tenDiaDiem: r.ten,
      tinhThanh: r.tinhthanh,
      danhHieu: r.danhhieu,
      moTa: r.mota,
      anhUrl: r.anh_url,
      loaiHinh: r.loai_hinh,
      isFavorited: true,
      createdAt: r.created_at,
    })),
    attractions: attsRes.rows.map((r) => ({
      maYeuThich: r.mayeuthich,
      maDiemTQ: r.madiemtq,
      maDiaDiem: r.madiadiem,
      ten: r.ten,
      tenDiem: r.ten,
      diaChi: r.diachi,
      moTa: r.mota,
      diemNoiBat: r.diemnoibat,
      giaVe: r.giave,
      gioMoCua: r.giomocua,
      tenDiaDiem: r.ten_dia_diem,
      tinhThanh: r.tinhthanh,
      anhDaiDien: r.anh_dai_dien,
      diemDanhGia: parseFloat(r.diem_danh_gia),
      soDanhGia: r.so_danh_gia,
      loaiHinh: r.loai_hinh,
      isFavorited: true,
      createdAt: r.created_at,
    })),
    hotels: hotelsRes.rows.map((r) => ({
      maYeuThich: r.mayeuthich,
      maKhachSan: r.makhachsan,
      ten: r.ten,
      tenKhachSan: r.ten,
      soSao: parseFloat(r.sosao),
      diaChi: r.diachi,
      moTa: r.mota,
      giaThamKhao: parseInt(r.giathamkhao, 10),
      diemNoiBat: r.diemnoibat,
      donViTinh: r.donvitinh,
      bookingUrl: r.booking_url,
      tenDiaDiem: r.ten_dia_diem,
      tinhThanh: r.tinhthanh,
      anhDaiDien: r.anh_dai_dien,
      diemDanhGia: parseFloat(r.diem_danh_gia),
      soDanhGia: r.so_danh_gia,
      tienNghi: r.tien_nghi,
      loaiHinh: r.loai_hinh,
      isFavorited: true,
      createdAt: r.created_at,
    })),
  };
};

// Bật/tắt trạng thái yêu thích: nếu mục đã có trong wishlist thì xóa đi, ngược lại thì thêm mới
const toggleWishlist = async (maNguoiDung, { maDiaDiem = null, maDiemTQ = null, maKhachSan = null, maYeuThich = null }) => {
  // Khởi tạo câu lệnh kiểm tra tồn tại và mảng tham số ($1 luôn là maNguoiDung)
  let checkSql = '';
  let checkParams = [maNguoiDung];

  // Xác định điều kiện kiểm tra theo thứ tự ưu tiên: mã yêu thích -> điểm tham quan -> khách sạn -> địa điểm
  if (maYeuThich) {
    checkSql = 'SELECT mayeuthich FROM YeuThich WHERE manguoidung = $1 AND mayeuthich = $2';
    checkParams.push(maYeuThich);
  } else if (maDiemTQ) {
    checkSql = 'SELECT mayeuthich FROM YeuThich WHERE manguoidung = $1 AND madiemtq = $2';
    checkParams.push(maDiemTQ);
  } else if (maKhachSan) {
    checkSql = 'SELECT mayeuthich FROM YeuThich WHERE manguoidung = $1 AND makhachsan = $2';
    checkParams.push(maKhachSan);
  } else if (maDiaDiem) {
    checkSql = 'SELECT mayeuthich FROM YeuThich WHERE manguoidung = $1 AND madiadiem = $2';
    checkParams.push(maDiaDiem);
  } else {
    // Nếu không truyền bất kỳ mã đối tượng nào thì báo lỗi đầu vào
    throw new Error('Can truyen maDiaDiem, maDiemTQ, maKhachSan hoac maYeuThich de yeu thich');
  }

  // Kiểm tra xem đối tượng đã tồn tại trong danh sách yêu thích của người dùng hay chưa
  const existingRes = await query(checkSql, checkParams);

  // Nếu đã tồn tại, thực hiện xóa khỏi bảng YeuThich và trả về trạng thái chưa yêu thích
  if (existingRes.rows.length > 0) {
    await query('DELETE FROM YeuThich WHERE mayeuthich = $1', [existingRes.rows[0].mayeuthich]);
    return { isFavorited: false };
  }

  // Nếu chưa tồn tại, thêm bản ghi mới vào bảng YeuThich ($1: người dùng, $2: địa điểm, $3: điểm TQ, $4: khách sạn)
  const insertSql = `
    INSERT INTO YeuThich (manguoidung, madiadiem, madiemtq, makhachsan)
    VALUES ($1, $2, $3, $4)
    RETURNING mayeuthich
  `;
  await query(insertSql, [maNguoiDung, maDiaDiem, maDiemTQ, maKhachSan]);
  return { isFavorited: true };
};

// Xóa trực tiếp một mục khỏi danh sách yêu thích của người dùng theo mã định danh truyền vào
const removeFromWishlist = async (maNguoiDung, { maDiaDiem = null, maDiemTQ = null, maKhachSan = null, maYeuThich = null }) => {
  // Trường hợp 1: xóa theo mã yêu thích (kèm điều kiện manguoidung = $1 để đảm bảo đúng chủ sở hữu)
  if (maYeuThich) {
    const res = await query(
      'DELETE FROM YeuThich WHERE manguoidung = $1 AND mayeuthich = $2 RETURNING mayeuthich',
      [maNguoiDung, maYeuThich]
    );
    return { success: true, isFavorited: false, count: res.rowCount };
  }
  // Trường hợp 2: xóa theo mã điểm tham quan
  if (maDiemTQ) {
    const res = await query(
      'DELETE FROM YeuThich WHERE manguoidung = $1 AND madiemtq = $2 RETURNING mayeuthich',
      [maNguoiDung, maDiemTQ]
    );
    return { success: true, isFavorited: false, count: res.rowCount };
  }
  // Trường hợp 3: xóa theo mã khách sạn
  if (maKhachSan) {
    const res = await query(
      'DELETE FROM YeuThich WHERE manguoidung = $1 AND makhachsan = $2 RETURNING mayeuthich',
      [maNguoiDung, maKhachSan]
    );
    return { success: true, isFavorited: false, count: res.rowCount };
  }
  // Trường hợp 4: xóa theo mã địa điểm
  if (maDiaDiem) {
    const res = await query(
      'DELETE FROM YeuThich WHERE manguoidung = $1 AND madiadiem = $2 RETURNING mayeuthich',
      [maNguoiDung, maDiaDiem]
    );
    return { success: true, isFavorited: false, count: res.rowCount };
  }
  // Không có mã nào hợp lệ để thực hiện xóa
  throw new Error('Can truyen maDiaDiem, maDiemTQ, maKhachSan hoac maYeuThich de xoa yeu thich');
};

// ================= 2. LỊCH SỬ TÌM KIẾM AI =================

// Lưu một lượt nhận diện ảnh địa danh bằng AI vào bảng LichSuTimKiem
const saveSearchHistory = async (maNguoiDung, maDiaDiem, anhTaiLenUrl, doTinCay, ketQuaTopK, ghiChu = null) => {
  // Chèn bản ghi lịch sử mới với 6 tham số:
  // $1: maNguoiDung, $2: maDiaDiem dự đoán cao nhất, $3: đường dẫn ảnh tải lên,
  // $4: độ tin cậy, $5: danh sách Top-K dự đoán dạng JSON, $6: ghi chú cá nhân
  const sql = `
    INSERT INTO LichSuTimKiem (manguoidung, madiadiem, anh_tailen_url, dotincay, ketquatopk, ghichu)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `;
  const result = await query(sql, [
    maNguoiDung,
    maDiaDiem,
    anhTaiLenUrl,
    doTinCay,
    JSON.stringify(ketQuaTopK),
    ghiChu,
  ]);
  // Trả về bản ghi lịch sử vừa được tạo
  return result.rows[0];
};

// Lấy danh sách lịch sử tìm kiếm AI của người dùng (có phân trang limit/offset) kèm dữ liệu chi tiết địa điểm
const getSearchHistory = async (maNguoiDung, limit = 100, offset = 0) => {
  // Truy vấn lịch sử tìm kiếm kết nối với bảng DiaDiem và LoaiHinhDuLich
  // Tham số: $1 = maNguoiDung, $2 = limit (số bản ghi), $3 = offset (vị trí bắt đầu)
  const sql = `
    SELECT 
      ls.malstimkiem, 
      ls.madiadiem, 
      d.ten AS ten_dia_diem, 
      d.tinhthanh, 
      d.danhhieu,
      d.mota,
      d.thoidiemlytuong,
      d.quymo,
      d.anh_url AS dia_diem_anh_url,
      COALESCE(ARRAY_AGG(DISTINCT lh.ten) FILTER (WHERE lh.ten IS NOT NULL), ARRAY[]::VARCHAR[]) AS loai_hinh,
      ls.anh_tailen_url, 
      ls.dotincay, 
      ls.ketquatopk, 
      ls.ghichu, 
      ls.searched_at
    FROM LichSuTimKiem ls
    LEFT JOIN DiaDiem d ON ls.madiadiem = d.madiadiem
    LEFT JOIN DiaDiem_LoaiHinh dl ON d.madiadiem = dl.madiadiem
    LEFT JOIN LoaiHinhDuLich lh ON dl.maloaihinh = lh.maloaihinh
    WHERE ls.manguoidung = $1
    GROUP BY ls.malstimkiem, ls.madiadiem, d.ten, d.tinhthanh, d.danhhieu, d.mota, d.thoidiemlytuong, d.quymo, d.anh_url, ls.anh_tailen_url, ls.dotincay, ls.ketquatopk, ls.ghichu, ls.searched_at
    ORDER BY ls.searched_at DESC
    LIMIT $2 OFFSET $3
  `;
  // Thực thi đồng thời truy vấn lịch sử và truy vấn danh mục địa điểm để bổ sung thông tin cho danh sách Top-K
  const [result, allLocationsRes] = await Promise.all([
    query(sql, [maNguoiDung, limit, offset]),
    query('SELECT madiadiem, ten, tinhthanh, danhhieu, anh_url FROM DiaDiem'),
  ]);

  // Tạo bảng tra cứu nhanh (Map) từ mã địa điểm sang thông tin cơ bản của địa điểm
  const locationMap = new Map((allLocationsRes.rows || []).map((loc) => [loc.madiadiem, loc]));

  // Chuẩn hóa từng bản ghi lịch sử trước khi trả về
  return result.rows.map((r) => {
    // Chuyển đổi chuỗi JSON ketquatopk thành mảng/đối tượng nếu PostgreSQL trả về dạng chuỗi
    let parsedTopK = typeof r.ketquatopk === 'string' ? JSON.parse(r.ketquatopk) : r.ketquatopk;
    if (Array.isArray(parsedTopK)) {
      // Bổ sung đầy đủ tên, tỉnh thành, danh hiệu, ảnh và chuẩn hóa độ tin cậy cho từng phần tử trong Top-K
      parsedTopK = parsedTopK.map((item, idx) => {
        const locDetail = (item.maDiaDiem && locationMap.get(item.maDiaDiem)) || {};
        // Ưu tiên tên đã lưu trong item, sau đó tra từ bảng DiaDiem, nhãn AI, hoặc tên địa điểm chính của bản ghi
        const locName = item.locationName || item.ten || locDetail.ten || item.label || (idx === 0 ? r.ten_dia_diem : 'Địa danh');
        // Chuẩn hóa độ tin cậy về thang phần trăm (0-100): hỗ trợ cả trường confidence (0-100) và score (0-1)
        const conf = typeof item.confidence !== 'undefined'
          ? parseFloat(item.confidence)
          : typeof item.score !== 'undefined'
          ? parseFloat((item.score * 100).toFixed(2))
          : (idx === 0 ? parseFloat(r.dotincay) : 0);

        return {
          ...item,
          maDiaDiem: item.maDiaDiem || locDetail.madiadiem || null,
          locationName: locName,
          ten: locName,
          tinhThanh: item.tinhThanh || locDetail.tinhthanh || '',
          danhHieu: item.danhHieu || locDetail.danhhieu || '',
          anhUrl: item.anhUrl || locDetail.anh_url || '',
          confidence: isNaN(conf) ? 0 : conf,
        };
      });
    }

    // Trả về đối tượng lịch sử đã chuẩn hóa sang camelCase; nếu không có ảnh tải lên thì dùng tạm ảnh đại diện địa điểm
    return {
      maLSTimKiem: r.malstimkiem,
      maDiaDiem: r.madiadiem,
      tenDiaDiem: r.ten_dia_diem,
      tinhThanh: r.tinhthanh,
      danhHieu: r.danhhieu,
      moTa: r.mota,
      thoiDiemLyTuong: r.thoidiemlytuong,
      quyMo: r.quymo,
      loaiHinh: r.loai_hinh,
      anhTaiLenUrl: r.anh_tailen_url || r.dia_diem_anh_url,
      diaDiemAnhUrl: r.dia_diem_anh_url,
      doTinCay: parseFloat(r.dotincay),
      ketQuaTopK: parsedTopK,
      ghiChu: r.ghichu,
      searchedAt: r.searched_at,
    };
  });
};

// Xóa tệp ảnh vật lý trên ổ đĩa khi lịch sử bị xóa, chỉ xóa nếu không còn bản ghi lịch sử nào khác tham chiếu tới ảnh này
const deleteHistoryImageFile = async (imageUrl) => {
  // Bỏ qua nếu đường dẫn không hợp lệ hoặc không thuộc thư mục ảnh lịch sử '/uploads/history/'
  if (!imageUrl || typeof imageUrl !== 'string') return;
  if (!imageUrl.startsWith('/uploads/history/')) return;

  // Tách lấy tên tệp tin bằng path.basename để tránh lỗi duyệt thư mục (path traversal)
  const filename = path.basename(imageUrl);
  if (!filename) return;

  try {
    // Kiểm tra trong cơ sở dữ liệu xem còn bản ghi nào khác đang sử dụng chung URL ảnh này không
    const checkSql = 'SELECT COUNT(*)::INT as count FROM LichSuTimKiem WHERE anh_tailen_url = $1';
    const checkRes = await query(checkSql, [imageUrl]);
    if (parseInt(checkRes.rows[0]?.count || '0', 10) > 0) {
      // Vẫn còn bản ghi tham chiếu nên giữ nguyên tệp ảnh
      return;
    }

    // Ghép đường dẫn tuyệt đối tới tệp ảnh và tiến hành xóa nếu tệp đang tồn tại trên đĩa
    const filePath = path.join(historyDir, filename);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
      console.log(`[InteractionModel] Da xoa file anh lich su: ${filename}`);
    }
  } catch (err) {
    // Ghi log lỗi xóa tệp nhưng không làm gián đoạn luồng xử lý chính
    console.error(`[InteractionModel] Loi khi xoa file anh ${filename}:`, err.message);
  }
};

// Dọn dẹp các tệp ảnh mồ côi trong thư mục uploads/history (ảnh còn trên đĩa nhưng không còn bản ghi nào trong DB tham chiếu)
const cleanOrphanedHistoryImages = async () => {
  try {
    // Nếu thư mục lịch sử chưa được tạo thì không cần dọn dẹp
    if (!fs.existsSync(historyDir)) return { deletedCount: 0 };

    // Lấy danh sách toàn bộ URL ảnh lịch sử hiện đang được tham chiếu trong bảng LichSuTimKiem
    const res = await query("SELECT DISTINCT anh_tailen_url FROM LichSuTimKiem WHERE anh_tailen_url LIKE '/uploads/history/%'");
    // Đưa tên các tệp đang sử dụng vào Set để tra cứu với độ phức tạp O(1)
    const activeFilenames = new Set(
      res.rows.map((r) => path.basename(r.anh_tailen_url)).filter(Boolean)
    );

    // Đọc toàn bộ danh sách tệp trong thư mục history và xóa những tệp không nằm trong tập đang sử dụng
    const allFiles = await fs.promises.readdir(historyDir);
    let deletedCount = 0;
    for (const file of allFiles) {
      if (!activeFilenames.has(file)) {
        const fullPath = path.join(historyDir, file);
        try {
          await fs.promises.unlink(fullPath);
          deletedCount++;
          console.log(`[InteractionModel] Da don dep anh khong dung: ${file}`);
        } catch (unlinkErr) {
          console.error(`[InteractionModel] Khong the xoa ${file}:`, unlinkErr.message);
        }
      }
    }
    return { deletedCount };
  } catch (err) {
    console.error('[InteractionModel] Loi khi don dep thu muc history:', err.message);
    return { deletedCount: 0 };
  }
};

// Xóa một bản ghi lịch sử tìm kiếm theo mã lịch sử ($1) và mã người dùng sở hữu ($2)
const deleteSearchHistory = async (maLSTimKiem, maNguoiDung) => {
  const sql = 'DELETE FROM LichSuTimKiem WHERE malstimkiem = $1 AND manguoidung = $2 RETURNING malstimkiem, anh_tailen_url';
  const result = await query(sql, [maLSTimKiem, maNguoiDung]);
  // Trả về null nếu không tìm thấy bản ghi khớp hoặc không thuộc người dùng này
  if (result.rows.length === 0) return null;
  // Trả về mã và URL ảnh để tầng gọi xử lý xóa tệp ảnh tương ứng
  return result.rows[0];
};

// Xóa toàn bộ lịch sử tìm kiếm của một người dùng ($1) và trả về danh sách bản ghi đã xóa
const clearAllSearchHistory = async (maNguoiDung) => {
  const sql = 'DELETE FROM LichSuTimKiem WHERE manguoidung = $1 RETURNING malstimkiem, anh_tailen_url';
  const result = await query(sql, [maNguoiDung]);
  return result.rows;
};

// Cập nhật ghi chú cá nhân cho một bản ghi lịch sử tìm kiếm ($1: ghi chú mới, $2: mã lịch sử, $3: mã người dùng)
const updateSearchHistoryNote = async (maLSTimKiem, maNguoiDung, ghiChu) => {
  const sql = `
    UPDATE LichSuTimKiem
    SET ghichu = $1
    WHERE malstimkiem = $2 AND manguoidung = $3
    RETURNING malstimkiem, ghichu
  `;
  const result = await query(sql, [ghiChu, maLSTimKiem, maNguoiDung]);
  if (result.rows.length === 0) return null;
  return result.rows[0];
};

// ================= 3. QUẢN LÝ ĐÁNH GIÁ & BÌNH LUẬN (ADMIN) =================

// Lấy danh sách gộp toàn bộ đánh giá khách sạn và điểm tham quan cho trang quản trị, hỗ trợ lọc, tìm kiếm và phân trang
const getAllReviews = async ({
  type = 'all',
  status = 'all',
  rating = 'all',
  search = '',
  page = 1,
  limit = 20,
} = {}) => {
  // Tính vị trí bản ghi bắt đầu theo trang hiện tại
  const offset = (page - 1) * limit;

  // Truy vấn hợp nhất (UNION ALL) đánh giá từ bảng DanhGiaKhachSan và DanhGiaDiemTQ
  // về cùng một cấu trúc cột thống nhất kèm thông tin người dùng và đối tượng được đánh giá
  const unionSql = `
    SELECT 
      dg.madanhgiaks AS id,
      'hotel' AS target_type,
      dg.makhachsan AS target_id,
      ks.ten AS target_name,
      d.ten AS location_name,
      u.hoten AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      dg.danhgia AS rating,
      dg.binhluan AS comment,
      dg.trangthai AS status,
      dg.created_at AS created_at
    FROM DanhGiaKhachSan dg
    JOIN NguoiDung u ON dg.manguoidung = u.manguoidung
    JOIN KhachSan ks ON dg.makhachsan = ks.makhachsan
    JOIN DiaDiem d ON ks.madiadiem = d.madiadiem

    UNION ALL

    SELECT 
      dg.madanhgiadtq AS id,
      'attraction' AS target_type,
      dg.madiemtq AS target_id,
      tq.ten AS target_name,
      d.ten AS location_name,
      u.hoten AS user_name,
      u.email AS user_email,
      u.avatar_url AS user_avatar,
      dg.danhgia AS rating,
      dg.binhluan AS comment,
      dg.trangthai AS status,
      dg.created_at AS created_at
    FROM DanhGiaDiemTQ dg
    JOIN NguoiDung u ON dg.manguoidung = u.manguoidung
    JOIN DiemThamQuan tq ON dg.madiemtq = tq.madiemtq
    JOIN DiaDiem d ON tq.madiadiem = d.madiadiem
  `;

  // Mảng điều kiện WHERE và mảng giá trị tham số truyền an toàn cho truy vấn động
  const conditions = [];
  const params = [];

  // Lọc theo loại đối tượng đánh giá ('hotel' hoặc 'attraction')
  if (type !== 'all' && ['hotel', 'attraction'].includes(type)) {
    params.push(type);
    conditions.push(`r.target_type = $${params.length}`);
  }

  // Lọc theo trạng thái kiểm duyệt ('Approved' hoặc 'Flagged')
  if (status !== 'all' && ['Approved', 'Flagged'].includes(status)) {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }

  // Lọc theo khoảng điểm số đánh giá (5 sao, 4 sao, 3 sao hoặc thấp hơn 3 sao)
  if (rating === '5') {
    conditions.push('r.rating >= 5.0');
  } else if (rating === '4') {
    conditions.push('r.rating >= 4.0 AND r.rating < 5.0');
  } else if (rating === '3') {
    conditions.push('r.rating >= 3.0 AND r.rating < 4.0');
  } else if (rating === 'low') {
    conditions.push('r.rating < 3.0');
  }

  // Lọc theo từ khóa tìm kiếm không phân biệt hoa thường trên tên người dùng, email, tên đối tượng, địa điểm hoặc nội dung bình luận
  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const pIdx = params.length;
    conditions.push(`(
      LOWER(r.user_name) LIKE $${pIdx} OR 
      LOWER(r.user_email) LIKE $${pIdx} OR 
      LOWER(r.target_name) LIKE $${pIdx} OR 
      LOWER(r.location_name) LIKE $${pIdx} OR 
      LOWER(COALESCE(r.comment, '')) LIKE $${pIdx}
    )`);
  }

  // Ghép các điều kiện lọc thành mệnh đề WHERE hoàn chỉnh
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Truy vấn thống kê tổng quan theo đúng bộ lọc: tổng số đánh giá, điểm trung bình và số đánh giá bị gắn cờ (Flagged)
  const countSql = `
    SELECT 
      COUNT(*)::INT AS total,
      COALESCE(ROUND(AVG(rating), 1), 5.0) AS avg_rating,
      COUNT(*) FILTER (WHERE status = 'Flagged')::INT AS flagged_count
    FROM (${unionSql}) r
    ${whereClause}
  `;
  const countRes = await query(countSql, params);
  const total = countRes.rows[0].total;
  const averageRating = parseFloat(countRes.rows[0].avg_rating || 5.0);
  const flaggedCount = countRes.rows[0].flagged_count;

  // Bổ sung tham số LIMIT và OFFSET vào cuối mảng params cho truy vấn lấy dữ liệu trang hiện tại
  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;

  // Truy vấn danh sách đánh giá theo trang, sắp xếp mới nhất trước
  const dataSql = `
    SELECT *
    FROM (${unionSql}) r
    ${whereClause}
    ORDER BY r.created_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;
  const dataRes = await query(dataSql, params);

  // Trả về dữ liệu thống kê, thông tin phân trang và danh sách đánh giá đã chuẩn hóa sang camelCase
  return {
    total,
    flaggedCount,
    averageRating,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    data: dataRes.rows.map((r) => ({
      id: r.id,
      targetType: r.target_type,
      targetId: r.target_id,
      targetName: r.target_name,
      locationName: r.location_name,
      userName: r.user_name,
      userEmail: r.user_email,
      userAvatar: r.user_avatar,
      rating: parseFloat(r.rating),
      comment: r.comment,
      status: r.status,
      createdAt: r.created_at,
    })),
  };
};

// Cập nhật trạng thái kiểm duyệt ('Approved' hoặc 'Flagged') của một đánh giá khách sạn hoặc điểm tham quan
const updateReviewStatus = async (type, id, status) => {
  // Kiểm tra giá trị trạng thái hợp lệ trước khi thao tác DB
  if (!['Approved', 'Flagged'].includes(status)) {
    throw new Error('Trang thai danh gia phai la Approved hoac Flagged');
  }

  // Cập nhật trên bảng đánh giá khách sạn ($1: trạng thái mới, $2: mã đánh giá)
  if (type === 'hotel') {
    const res = await query(
      'UPDATE DanhGiaKhachSan SET trangthai = $1 WHERE madanhgiaks = $2 RETURNING madanhgiaks, trangthai',
      [status, id]
    );
    return res.rows[0] || null;
  }

  // Cập nhật trên bảng đánh giá điểm tham quan ($1: trạng thái mới, $2: mã đánh giá)
  if (type === 'attraction') {
    const res = await query(
      'UPDATE DanhGiaDiemTQ SET trangthai = $1 WHERE madanhgiadtq = $2 RETURNING madanhgiadtq, trangthai',
      [status, id]
    );
    return res.rows[0] || null;
  }

  // Loại đánh giá không khớp hai giá trị được hỗ trợ
  throw new Error('Loai danh gia khong hop le (phai la hotel hoac attraction)');
};

// Xóa vĩnh viễn một đánh giá theo loại ('hotel' hoặc 'attraction') và mã đánh giá ($1)
const deleteReview = async (type, id) => {
  // Xóa đánh giá khách sạn, trả về true nếu có bản ghi bị xóa
  if (type === 'hotel') {
    const res = await query('DELETE FROM DanhGiaKhachSan WHERE madanhgiaks = $1 RETURNING madanhgiaks', [id]);
    return res.rows.length > 0;
  }

  // Xóa đánh giá điểm tham quan, trả về true nếu có bản ghi bị xóa
  if (type === 'attraction') {
    const res = await query('DELETE FROM DanhGiaDiemTQ WHERE madanhgiadtq = $1 RETURNING madanhgiadtq', [id]);
    return res.rows.length > 0;
  }

  // Báo lỗi nếu truyền loại đánh giá không hợp lệ
  throw new Error('Loai danh gia khong hop le (phai la hotel hoac attraction)');
};

// Xuất toàn bộ các hàm model quản lý yêu thích, lịch sử tìm kiếm AI và đánh giá
module.exports = {
  getWishlist,
  toggleWishlist,
  removeFromWishlist,
  saveSearchHistory,
  getSearchHistory,
  deleteSearchHistory,
  clearAllSearchHistory,
  updateSearchHistoryNote,
  deleteHistoryImageFile,
  cleanOrphanedHistoryImages,
  getAllReviews,
  updateReviewStatus,
  deleteReview,
};
