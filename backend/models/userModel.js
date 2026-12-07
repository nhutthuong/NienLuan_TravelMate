// Nhập pool kết nối (cho các thao tác transaction) và hàm query (cho truy vấn đơn) từ cấu hình cơ sở dữ liệu
const { pool, query } = require('../config/db');

// Tìm một người dùng theo địa chỉ email (tham số $1), so sánh không phân biệt chữ hoa chữ thường
const findByEmail = async (email) => {
  const text = `
    SELECT manguoidung, hoten, email, matkhau_hash, google_id, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at
    FROM NguoiDung
    WHERE LOWER(email) = LOWER($1)
  `;
  const result = await query(text, [email]);
  return result.rows[0] || null;
};

// Tìm một người dùng theo mã định danh Google OAuth (tham số $1: googleId)
const findByGoogleId = async (googleId) => {
  const text = `
    SELECT manguoidung, hoten, email, matkhau_hash, google_id, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at
    FROM NguoiDung
    WHERE google_id = $1
  `;
  const result = await query(text, [googleId]);
  return result.rows[0] || null;
};

// Cờ đánh dấu đã kiểm tra/bổ sung cột NgaySinh nhằm tránh chạy lại kiểm tra schema nhiều lần trong vòng đời tiến trình
let isMigrationChecked = false;

// Đảm bảo bảng NguoiDung đã có cột NgaySinh (tự động ALTER TABLE nếu cơ sở dữ liệu phiên bản cũ chưa có cột này)
const ensureNgaySinhColumn = async () => {
  if (isMigrationChecked) return;
  try {
    await query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'nguoidung' AND column_name = 'ngaysinh'
        ) THEN
          ALTER TABLE NguoiDung ADD COLUMN NgaySinh DATE;
        END IF;
      END $$;
    `);
    isMigrationChecked = true;
  } catch (_) {}
};

// Tìm người dùng theo khóa chính mã người dùng ($1), trả kèm ngày sinh định dạng 'YYYY-MM-DD'
const findById = async (maNguoiDung) => {
  // Đảm bảo cột ngaysinh tồn tại trước khi truy vấn
  await ensureNgaySinhColumn();
  const text = `
    SELECT manguoidung, hoten, email, matkhau_hash, google_id, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at,
           TO_CHAR(ngaysinh, 'YYYY-MM-DD') AS ngaysinh
    FROM NguoiDung
    WHERE manguoidung = $1
  `;
  try {
    const result = await query(text, [maNguoiDung]);
    return result.rows[0] || null;
  } catch (_err) {
    // Phương án dự phòng nếu DB chưa có quyền thêm cột ngaysinh: truy vấn các cột chuẩn và trả ngaysinh = NULL
    const fallbackText = `
      SELECT manguoidung, hoten, email, matkhau_hash, google_id, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at, NULL AS ngaysinh
      FROM NguoiDung
      WHERE manguoidung = $1
    `;
    const fallbackResult = await query(fallbackText, [maNguoiDung]);
    return fallbackResult.rows[0] || null;
  }
};

// Tạo tài khoản đăng ký nội bộ (email + mật khẩu đã băm) và lưu sở thích ban đầu trong cùng một transaction
const createLocal = async ({ hoTen, email, matKhauHash }, maLoaiHinhList = []) => {
  // Mượn một kết nối riêng từ pool để gom thao tác tạo user và thêm sở thích vào một giao dịch
  const client = await pool.connect();
  try {
    // Bắt đầu giao dịch
    await client.query('BEGIN');

    // Chèn bản ghi người dùng mới với phương thức xác thực 'local', vai trò 'Member' và trạng thái 'Active'
    // Tham số: $1 = hoTen, $2 = email, $3 = matKhauHash
    const insertUserText = `
      INSERT INTO NguoiDung (hoten, email, matkhau_hash, phuongthucxacthuc, vaitro, trangthai)
      VALUES ($1, $2, $3, 'local', 'Member', 'Active')
      RETURNING manguoidung, hoten, email, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at
    `;
    const userRes = await client.query(insertUserText, [hoTen, email, matKhauHash]);
    const newUser = userRes.rows[0];

    // Nếu người dùng đã chọn sở thích du lịch khi đăng ký, lưu từng mã loại hình vào bảng SoThichNguoiDung
    if (Array.isArray(maLoaiHinhList) && maLoaiHinhList.length > 0) {
      for (const maLoaiHinh of maLoaiHinhList) {
        await client.query(
          'INSERT INTO SoThichNguoiDung (manguoidung, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [newUser.manguoidung, maLoaiHinh]
        );
      }
    }

    // Xác nhận hoàn tất giao dịch và trả về thông tin người dùng vừa tạo (không chứa mật khẩu)
    await client.query('COMMIT');
    return newUser;
  } catch (err) {
    // Hoàn tác toàn bộ thay đổi nếu có lỗi xảy ra
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Luôn trả kết nối về pool sau khi kết thúc
    client.release();
  }
};

// Tạo mới tài khoản người dùng đăng nhập lần đầu bằng Google OAuth
// Tham số: $1 = hoTen, $2 = email, $3 = googleId, $4 = avatarUrl (matkhau_hash để NULL)
const createGoogle = async ({ hoTen, email, googleId, avatarUrl }) => {
  const text = `
    INSERT INTO NguoiDung (hoten, email, google_id, phuongthucxacthuc, matkhau_hash, avatar_url, vaitro, trangthai)
    VALUES ($1, $2, $3, 'google', NULL, $4, 'Member', 'Active')
    RETURNING manguoidung, hoten, email, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at
  `;
  const result = await query(text, [hoTen, email, googleId, avatarUrl]);
  return result.rows[0];
};

// Liên kết tài khoản đã có với Google OAuth (chuyển sang xác thực 'google', xóa mật khẩu cũ, chỉ cập nhật avatar nếu chưa có)
// Tham số: $1 = maNguoiDung, $2 = googleId, $3 = avatarUrl
const linkGoogleAccount = async (maNguoiDung, googleId, avatarUrl) => {
  const text = `
    UPDATE NguoiDung
    SET google_id = $2,
        phuongthucxacthuc = 'google',
        matkhau_hash = NULL,
        avatar_url = COALESCE(avatar_url, $3)
    WHERE manguoidung = $1
    RETURNING manguoidung, hoten, email, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at
  `;
  const result = await query(text, [maNguoiDung, googleId, avatarUrl]);
  return result.rows[0];
};

// Lấy danh sách sở thích du lịch (mã, tên, mô tả loại hình) của một người dùng ($1)
const getPreferences = async (maNguoiDung) => {
  const text = `
    SELECT st.maloaihinh, lh.ten, lh.mota
    FROM SoThichNguoiDung st
    JOIN LoaiHinhDuLich lh ON st.maloaihinh = lh.maloaihinh
    WHERE st.manguoidung = $1
    ORDER BY st.maloaihinh ASC
  `;
  const result = await query(text, [maNguoiDung]);
  return result.rows;
};

// Thay thế toàn bộ danh sách sở thích du lịch của người dùng trong một transaction
const updatePreferences = async (maNguoiDung, maLoaiHinhList = []) => {
  const client = await pool.connect();
  try {
    // Bắt đầu giao dịch để đảm bảo xóa cũ và chèn mới diễn ra đồng bộ
    await client.query('BEGIN');

    // Xóa toàn bộ sở thích cũ của người dùng ($1)
    await client.query('DELETE FROM SoThichNguoiDung WHERE manguoidung = $1', [maNguoiDung]);

    // Chèn lại danh sách mã loại hình mới, bỏ qua trùng lặp nhờ ON CONFLICT DO NOTHING
    if (Array.isArray(maLoaiHinhList) && maLoaiHinhList.length > 0) {
      for (const maLoaiHinh of maLoaiHinhList) {
        await client.query(
          'INSERT INTO SoThichNguoiDung (manguoidung, maloaihinh) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [maNguoiDung, maLoaiHinh]
        );
      }
    }

    // Xác nhận hoàn tất giao dịch và trả về danh sách mã loại hình đã cập nhật
    await client.query('COMMIT');
    return maLoaiHinhList;
  } catch (err) {
    // Hoàn tác nếu có lỗi để không bị mất danh sách sở thích cũ
    await client.query('ROLLBACK');
    throw err;
  } finally {
    // Giải phóng kết nối về lại pool
    client.release();
  }
};

// Lấy danh sách người dùng cho trang quản trị, hỗ trợ tìm kiếm theo tên/email, lọc trạng thái và phân trang
const getAllUsers = async ({ search = '', trangThai = '', page = 1, limit = 50 }) => {
  // Tính vị trí bản ghi bắt đầu theo số trang và kích thước trang
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  // Lọc theo từ khóa tìm kiếm không phân biệt hoa thường trên họ tên hoặc email
  if (search) {
    params.push(`%${search.trim().toLowerCase()}%`);
    conditions.push(`(LOWER(u.hoten) LIKE $${params.length} OR LOWER(u.email) LIKE $${params.length})`);
  }

  // Lọc theo trạng thái tài khoản hợp lệ ('Active' hoặc 'Banned')
  if (trangThai && ['Active', 'Banned'].includes(trangThai)) {
    params.push(trangThai);
    conditions.push(`u.trangthai = $${params.length}`);
  }

  // Ghép các điều kiện lọc thành mệnh đề WHERE
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Truy vấn tổng số người dùng thỏa bộ lọc để tính tổng số trang
  const countQuery = `SELECT COUNT(*)::INT AS total FROM NguoiDung u ${whereClause}`;
  const countRes = await query(countQuery, params);
  const total = countRes.rows[0].total;

  // Bổ sung tham số LIMIT và OFFSET vào cuối mảng params cho truy vấn phân trang
  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;

  // Truy vấn danh sách người dùng kèm số lượt quét AI (scans_count) và số mục yêu thích (wishlist_count)
  const listQuery = `
    SELECT 
      u.manguoidung, 
      u.hoten, 
      u.email, 
      u.phuongthucxacthuc, 
      u.avatar_url, 
      u.vaitro, 
      u.trangthai, 
      u.created_at,
      COALESCE((SELECT COUNT(*)::INT FROM LichSuTimKiem ls WHERE ls.manguoidung = u.manguoidung), 0) AS scans_count,
      COALESCE((SELECT COUNT(*)::INT FROM YeuThich yt WHERE yt.manguoidung = u.manguoidung), 0) AS wishlist_count
    FROM NguoiDung u
    ${whereClause}
    ORDER BY u.created_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;
  const listRes = await query(listQuery, params);

  // Chuẩn hóa danh sách người dùng (cung cấp cả tên trường tiếng Anh lẫn tiếng Việt cho tương thích Frontend) cùng thông tin phân trang
  return {
    users: listRes.rows.map((row) => ({
      manguoidung: row.manguoidung,
      hoten: row.hoten,
      email: row.email,
      phuongthucxacthuc: row.phuongthucxacthuc,
      avatar_url: row.avatar_url,
      vaitro: row.vaitro,
      trangthai: row.trangthai,
      created_at: row.created_at,
      scansCount: parseInt(row.scans_count || 0, 10),
      wishlistCount: parseInt(row.wishlist_count || 0, 10),
      soLuotQuet: parseInt(row.scans_count || 0, 10),
      soYeuThich: parseInt(row.wishlist_count || 0, 10),
    })),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

// Cập nhật trạng thái tài khoản người dùng ('Active' hoặc 'Banned') theo mã ($1: maNguoiDung, $2: trangThai)
const updateStatus = async (maNguoiDung, trangThai) => {
  const text = `
    UPDATE NguoiDung
    SET trangthai = $2
    WHERE manguoidung = $1
    RETURNING manguoidung, hoten, email, vaitro, trangthai
  `;
  const result = await query(text, [maNguoiDung, trangThai]);
  return result.rows[0] || null;
};

// Thống kê các chỉ số tổng quan cho bảng điều khiển quản trị (Admin Dashboard)
const getAdminStats = async () => {
  // Đếm tổng số người dùng, khách sạn, điểm tham quan và lượt quét ảnh AI
  const usersRes = await query('SELECT COUNT(*)::INT AS total FROM NguoiDung');
  const hotelsRes = await query('SELECT COUNT(*)::INT AS total FROM KhachSan');
  const attractionsRes = await query('SELECT COUNT(*)::INT AS total FROM DiemThamQuan');
  const scansRes = await query('SELECT COUNT(*)::INT AS total FROM LichSuTimKiem');
  // Đếm số đánh giá đang bị gắn cờ cần kiểm duyệt ở cả khách sạn và điểm tham quan
  const reviewsKsRes = await query("SELECT COUNT(*)::INT AS total FROM DanhGiaKhachSan WHERE trangthai = 'Flagged'");
  const reviewsDtqRes = await query("SELECT COUNT(*)::INT AS total FROM DanhGiaDiemTQ WHERE trangthai = 'Flagged'");
  // Thống kê số lượt quét AI phân bổ theo từng địa điểm du lịch (sắp xếp giảm dần theo số lượt quét)
  const locationScansRes = await query(`
    SELECT d.madiadiem, d.ten, COUNT(ls.madiadiem)::INT AS count
    FROM DiaDiem d
    LEFT JOIN LichSuTimKiem ls ON d.madiadiem = ls.madiadiem
    GROUP BY d.madiadiem, d.ten
    ORDER BY count DESC, d.madiadiem ASC
  `);

  // Tổng hợp và trả về đối tượng số liệu thống kê
  return {
    totalUsers: usersRes.rows[0].total,
    totalHotels: hotelsRes.rows[0].total,
    totalAttractions: attractionsRes.rows[0].total,
    totalScans: scansRes.rows[0].total,
    flaggedReviewsCount: reviewsKsRes.rows[0].total + reviewsDtqRes.rows[0].total,
    locationScans: locationScansRes.rows,
  };
};

// Cập nhật thông tin hồ sơ cá nhân của người dùng (họ tên, ảnh đại diện, ngày sinh)
const updateProfile = async (maNguoiDung, { hoTen, avatarUrl, ngaySinh }) => {
  // Đảm bảo cột ngaysinh tồn tại trước khi thực hiện cập nhật
  await ensureNgaySinhColumn();
  // Xây dựng danh sách cặp cột = tham số cần cập nhật động theo những trường thực sự được truyền lên
  const fields = [];
  const params = [];

  // Chỉ cập nhật họ tên nếu có giá trị không rỗng
  if (hoTen !== undefined && hoTen.trim()) {
    params.push(hoTen.trim());
    fields.push(`hoten = $${params.length}`);
  }

  // Cho phép cập nhật hoặc xóa ảnh đại diện nếu trường avatarUrl được truyền vào
  if (avatarUrl !== undefined) {
    params.push(avatarUrl);
    fields.push(`avatar_url = $${params.length}`);
  }

  // Cập nhật ngày sinh; nếu chuỗi rỗng thì lưu NULL để xóa ngày sinh
  if (ngaySinh !== undefined) {
    params.push(ngaySinh && ngaySinh.trim() ? ngaySinh.trim() : null);
    fields.push(`ngaysinh = $${params.length}`);
  }

  // Nếu không có trường nào thay đổi thì trả lại thông tin hiện tại của người dùng
  if (fields.length === 0) {
    return findById(maNguoiDung);
  }

  // Thêm maNguoiDung vào cuối mảng params cho điều kiện WHERE
  params.push(maNguoiDung);
  const text = `
    UPDATE NguoiDung
    SET ${fields.join(', ')}
    WHERE manguoidung = $${params.length}
    RETURNING manguoidung, hoten, email, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at,
              TO_CHAR(ngaysinh, 'YYYY-MM-DD') AS ngaysinh
  `;

  try {
    const result = await query(text, params);
    return result.rows[0] || null;
  } catch (_err) {
    // Nếu xảy ra lỗi do cột ngaysinh chưa tồn tại trên cơ sở dữ liệu, thực hiện phương án dự phòng bỏ qua cập nhật/truy vấn cột ngaysinh
    const fallbackFields = fields.filter((f) => !f.startsWith('ngaysinh'));
    if (fallbackFields.length === 0) {
      return findById(maNguoiDung);
    }
    // Xây dựng lại mảng tham số tương ứng với các trường còn lại (không có ngaysinh)
    const fallbackParams = [];
    if (hoTen !== undefined && hoTen.trim()) fallbackParams.push(hoTen.trim());
    if (avatarUrl !== undefined) fallbackParams.push(avatarUrl);
    fallbackParams.push(maNguoiDung);

    // Đánh lại số thứ tự placeholder ($1, $2, ...) cho khớp với mảng fallbackParams
    const fallbackSql = `
      UPDATE NguoiDung
      SET ${fallbackFields.map((f, idx) => f.replace(/\$\d+/, `$${idx + 1}`)).join(', ')}
      WHERE manguoidung = $${fallbackParams.length}
      RETURNING manguoidung, hoten, email, phuongthucxacthuc, avatar_url, vaitro, trangthai, created_at, NULL AS ngaysinh
    `;
    const fallbackRes = await query(fallbackSql, fallbackParams);
    return fallbackRes.rows[0] || null;
  }
};

// Cập nhật mật khẩu đã băm mới cho người dùng ($1: maNguoiDung, $2: newPasswordHash)
const updatePassword = async (maNguoiDung, newPasswordHash) => {
  const text = `
    UPDATE NguoiDung
    SET matkhau_hash = $2
    WHERE manguoidung = $1
    RETURNING manguoidung, email
  `;
  const result = await query(text, [maNguoiDung, newPasswordHash]);
  return result.rows[0] || null;
};

// Xuất toàn bộ các hàm model quản lý tài khoản, xác thực, sở thích và thống kê quản trị
module.exports = {
  findByEmail,
  findByGoogleId,
  findById,
  createLocal,
  createGoogle,
  linkGoogleAccount,
  getPreferences,
  updatePreferences,
  getAllUsers,
  updateStatus,
  getAdminStats,
  updateProfile,
  updatePassword,
};
