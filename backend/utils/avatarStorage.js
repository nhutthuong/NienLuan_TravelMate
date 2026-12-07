// Tiện ích quản lý lưu trữ và dọn dẹp tệp ảnh đại diện (avatar) người dùng trên ổ đĩa cục bộ
const path = require('path');
const fs = require('fs');
const { query } = require('../config/db');

// Đường dẫn tuyệt đối đến thư mục lưu trữ ảnh avatar do người dùng tải lên
const avatarDir = path.join(__dirname, '../uploads/avatars');

// Đảm bảo thư mục lưu avatar luôn tồn tại ngay khi khởi chạy module (tạo đệ quy cả thư mục cha nếu thiếu)
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

/**
 * Xóa một tệp avatar trên đĩa nếu không còn bất kỳ người dùng nào trong hệ thống sử dụng.
 * @param {string} avatarUrl - URL hoặc tên tệp của avatar cần kiểm tra xóa
 * @returns {Promise<boolean>} Trả về true nếu đã xóa tệp thành công, ngược lại trả về false
 */
const deleteAvatarFile = async (avatarUrl) => {
  try {
    // Bỏ qua ngay nếu đầu vào rỗng hoặc không phải kiểu chuỗi
    if (!avatarUrl || typeof avatarUrl !== 'string') return false;

    // Không xử lý ảnh lưu ở máy chủ bên thứ ba (ví dụ ảnh Google OAuth, URL tuyệt đối) hoặc chuỗi base64 data URI
    if (
      avatarUrl.startsWith('http://') ||
      avatarUrl.startsWith('https://') ||
      avatarUrl.startsWith('data:')
    ) {
      return false;
    }

    // Chỉ trích xuất phần tên tệp cuối cùng và yêu cầu đúng tiền tố 'avatar-' do hệ thống sinh ra
    const filename = path.basename(avatarUrl);
    if (!filename || !filename.startsWith('avatar-')) return false;

    // Ghép thành đường dẫn đầy đủ trong thư mục uploads/avatars
    const fullPath = path.join(avatarDir, filename);

    // Kiểm tra bảo mật ngăn chặn tấn công directory traversal (đảm bảo tệp đích vẫn nằm trong avatarDir)
    const resolvedPath = path.resolve(fullPath);
    if (!resolvedPath.startsWith(path.resolve(avatarDir))) {
      return false;
    }

    // Nếu tệp không còn tồn tại trên đĩa thì kết thúc sớm
    if (!fs.existsSync(resolvedPath)) {
      return false;
    }

    // Truy vấn CSDL để đếm xem còn bản ghi người dùng nào đang tham chiếu tới tệp avatar này không
    const checkSql = `
      SELECT COUNT(*) AS count
      FROM NguoiDung
      WHERE avatar_url LIKE $1
    `;
    const checkRes = await query(checkSql, [`%${filename}%`]);
    // Chuyển kết quả COUNT từ chuỗi sang số nguyên hệ thập phân
    const inUseCount = parseInt(checkRes.rows[0]?.count || 0, 10);

    // Chỉ xóa tệp khi chắc chắn không còn người dùng nào sử dụng để giải phóng dung lượng đĩa
    if (inUseCount === 0) {
      await fs.promises.unlink(resolvedPath);
      console.log(`[Avatar Cleanup] Đã xóa file avatar cũ không còn sử dụng: ${filename}`);
      return true;
    }

    // Tệp vẫn đang được ít nhất một người dùng sử dụng nên giữ nguyên
    return false;
  } catch (err) {
    // Ghi log lỗi nhưng không ném ngoại lệ ra ngoài để tránh làm gián đoạn luồng cập nhật hồ sơ chính
    console.error('[Avatar Cleanup] Lỗi khi xóa file avatar:', err.message);
    return false;
  }
};

/**
 * Dọn dẹp toàn bộ tệp avatar rác/thừa trong thư mục uploads/avatars.
 * Nguyên tắc: "Đang sử dụng thì mới để lại, không còn sử dụng nữa thì xóa".
 * @returns {Promise<number>} Tổng số lượng tệp đã được xóa khỏi ổ đĩa
 */
const cleanupUnusedAvatars = async () => {
  try {
    // Nếu thư mục lưu avatar chưa tồn tại thì không có tệp nào cần dọn dẹp
    if (!fs.existsSync(avatarDir)) return 0;

    // Lấy toàn bộ danh sách avatar_url duy nhất đang được người dùng sử dụng trong bảng NguoiDung
    const res = await query(`
      SELECT DISTINCT avatar_url
      FROM NguoiDung
      WHERE avatar_url IS NOT NULL AND avatar_url <> ''
    `);

    // Chuẩn hóa thành tập hợp (Set) các tên tệp đang hoạt động để tra cứu nhanh O(1)
    const activeFilenames = new Set(
      res.rows
        .map((r) => r.avatar_url)
        .filter((url) => url && typeof url === 'string')
        .map((url) => path.basename(url))
        .filter((name) => name && name.startsWith('avatar-'))
    );

    // Đọc danh sách toàn bộ tên tệp hiện có trên ổ đĩa trong thư mục avatarDir
    const filesOnDisk = await fs.promises.readdir(avatarDir);
    let deletedCount = 0;

    // Quét từng tệp trên đĩa và đối chiếu với tập hợp đang sử dụng trong CSDL
    for (const file of filesOnDisk) {
      // Chỉ xử lý các tệp avatar có tiền tố 'avatar-' do hệ thống sinh ra, bỏ qua tệp khác (như .gitkeep)
      if (!file.startsWith('avatar-')) continue;

      // Nếu tên tệp không xuất hiện trong tập hợp activeFilenames thì xem là tệp rác và tiến hành xóa
      if (!activeFilenames.has(file)) {
        const filePath = path.join(avatarDir, file);
        try {
          await fs.promises.unlink(filePath);
          deletedCount++;
          console.log(`[Avatar Cleanup] Đã dọn dẹp file avatar rác: ${file}`);
        } catch (unlinkErr) {
          // Bắt lỗi riêng từng tệp để nếu một tệp bị khóa thì vòng lặp vẫn tiếp tục dọn các tệp còn lại
          console.error(`[Avatar Cleanup] Không thể xóa file ${file}:`, unlinkErr.message);
        }
      }
    }

    // Trả về tổng số tệp rác đã dọn dẹp thành công
    return deletedCount;
  } catch (err) {
    // Ghi log lỗi tổng và trả về 0 để tiến trình gọi dọn dẹp không bị sập
    console.error('[Avatar Cleanup] Lỗi khi dọn dẹp avatar rác:', err.message);
    return 0;
  }
};

// Xuất các hàm xử lý và đường dẫn thư mục avatar
module.exports = {
  deleteAvatarFile,
  cleanupUnusedAvatars,
  avatarDir,
};

