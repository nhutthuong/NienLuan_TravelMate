// Tiện ích quản lý lưu trữ và dọn dẹp tệp ảnh địa danh, điểm tham quan và khách sạn trên frontend
const path = require('path');
const fs = require('fs');
const { query } = require('../config/db');

// Đường dẫn thư mục ảnh nguồn (public) và thư mục ảnh đã build (dist) của phía frontend
const locationImagesDir = path.resolve(__dirname, '../../frontend/public/images');
const distImagesDir = path.resolve(__dirname, '../../frontend/dist/images');
// Danh sách các tệp ảnh mặc định được bảo vệ, tuyệt đối không xóa dù không xuất hiện trong CSDL
const PROTECTED_FILENAMES = new Set(['vinh_ha_long.jpg']);

// Đảm bảo thư mục public/images luôn tồn tại trước khi thực hiện các thao tác đọc/ghi ảnh
if (!fs.existsSync(locationImagesDir)) {
  fs.mkdirSync(locationImagesDir, { recursive: true });
}

/**
 * Xóa một tệp ảnh địa danh trên đĩa nếu không còn bất kỳ bản ghi nào trong các bảng
 * DiaDiem, MediaDiemThamQuan, MediaKhachSan đang tham chiếu tới tệp này.
 * @param {string} imageUrl - URL hoặc đường dẫn ảnh (VD: /images/cho_noi.jpg)
 * @returns {Promise<boolean>} true nếu đã xóa tệp (không còn ai dùng), false nếu tệp đang được dùng hoặc không hợp lệ
 */
const deleteLocationImageFile = async (imageUrl) => {
  try {
    // Bỏ qua nếu tham số rỗng hoặc không phải chuỗi
    if (!imageUrl || typeof imageUrl !== 'string') return false;

    // Không xử lý ảnh dùng URL tuyệt đối bên ngoài (http/https) hoặc chuỗi ảnh nhúng (data URI)
    if (
      imageUrl.startsWith('http://') ||
      imageUrl.startsWith('https://') ||
      imageUrl.startsWith('data:')
    ) {
      return false;
    }

    // Lấy tên tệp thuần và bỏ qua nếu rỗng hoặc nằm trong danh sách ảnh mặc định cần bảo vệ
    const filename = path.basename(imageUrl);
    if (!filename || PROTECTED_FILENAMES.has(filename)) return false;

    // Ngăn chặn lỗ hổng directory traversal bằng cách kiểm tra đường dẫn sau khi chuẩn hóa vẫn nằm trong locationImagesDir
    const fullPath = path.join(locationImagesDir, filename);
    const resolvedPath = path.resolve(fullPath);
    if (!resolvedPath.startsWith(path.resolve(locationImagesDir))) {
      return false;
    }

    // Cộng tổng số lượt tham chiếu đến tên tệp này trên cả 3 bảng: DiaDiem, MediaDiemThamQuan và MediaKhachSan
    const checkSql = `
      SELECT (
        (SELECT COUNT(*) FROM DiaDiem WHERE anh_url LIKE $1) +
        (SELECT COUNT(*) FROM MediaDiemThamQuan WHERE media_url LIKE $1) +
        (SELECT COUNT(*) FROM MediaKhachSan WHERE media_url LIKE $1)
      ) AS count
    `;
    const checkRes = await query(checkSql, [`%${filename}%`]);
    const inUseCount = parseInt(checkRes.rows[0]?.count || 0, 10);

    // Chỉ tiến hành xóa tệp khi tổng số lượt sử dụng trên toàn CSDL bằng 0
    if (inUseCount === 0) {
      // Xóa tệp trong thư mục nguồn frontend/public/images nếu tệp tồn tại
      if (fs.existsSync(resolvedPath)) {
        await fs.promises.unlink(resolvedPath);
        console.log(`[Location Cleanup] Đã xóa file ảnh không còn sử dụng: ${filename}`);
      }

      // Đồng bộ xóa luôn bản sao trong thư mục build frontend/dist/images (nếu đã build trước đó)
      if (fs.existsSync(distImagesDir)) {
        const distFilePath = path.join(distImagesDir, filename);
        if (fs.existsSync(distFilePath)) {
          try {
            await fs.promises.unlink(distFilePath);
          } catch (e) {
            // Bỏ qua lỗi không nghiêm trọng nếu bản sao trên thư mục dist không thể xóa
          }
        }
      }

      return true;
    }

    // Ảnh vẫn đang được ít nhất một mục sử dụng nên giữ lại
    return false;
  } catch (err) {
    // Ghi log lỗi và trả về false để không ảnh hưởng tới thao tác CRUD chính
    console.error('[Location Cleanup] Lỗi khi xóa file ảnh địa danh:', err.message);
    return false;
  }
};

/**
 * Dọn dẹp toàn bộ tệp ảnh địa danh thừa trong thư mục public/images (và đồng bộ sang dist/images).
 * Nguyên tắc: "Đang sử dụng thì mới để lại, không còn sử dụng nữa thì xóa".
 * @returns {Promise<number>} Tổng số lượng tệp ảnh thừa đã được xóa
 */
const cleanupAllUnusedLocationImages = async () => {
  try {
    // Nếu thư mục ảnh không tồn tại thì không có gì để dọn
    if (!fs.existsSync(locationImagesDir)) return 0;

    // Truy vấn song song cả 3 bảng để thu thập toàn bộ đường dẫn ảnh đang được sử dụng
    const [resLoc, resDtq, resKs] = await Promise.all([
      query(`SELECT DISTINCT anh_url AS url FROM DiaDiem WHERE anh_url IS NOT NULL AND anh_url <> ''`),
      query(`SELECT DISTINCT media_url AS url FROM MediaDiemThamQuan WHERE media_url IS NOT NULL AND media_url <> ''`),
      query(`SELECT DISTINCT media_url AS url FROM MediaKhachSan WHERE media_url IS NOT NULL AND media_url <> ''`),
    ]);

    // Gộp kết quả từ 3 bảng thành tập hợp (Set) các tên tệp hợp lệ đang sử dụng để tra cứu nhanh
    const activeFilenames = new Set(
      [...resLoc.rows, ...resDtq.rows, ...resKs.rows]
        .map((r) => r.url)
        .filter((url) => url && typeof url === 'string')
        .map((url) => path.basename(url))
        .filter((name) => Boolean(name))
    );

    // Đọc danh sách toàn bộ tệp đang có trong thư mục frontend/public/images
    const filesOnDisk = await fs.promises.readdir(locationImagesDir);
    let deletedCount = 0;

    // Chỉ xét xóa các định dạng tệp ảnh phổ biến, tránh xóa nhầm tệp cấu hình hay tài nguyên khác
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];

    for (const file of filesOnDisk) {
      // Lấy phần mở rộng (chữ thường); bỏ qua nếu không phải ảnh cho phép hoặc nằm trong danh sách bảo vệ
      const ext = path.extname(file).toLowerCase();
      if (!allowedExts.includes(ext) || PROTECTED_FILENAMES.has(file)) continue;

      // Nếu tệp không nằm trong danh sách ảnh đang sử dụng thì xóa khỏi public/images và dist/images
      if (!activeFilenames.has(file)) {
        const filePath = path.join(locationImagesDir, file);
        try {
          await fs.promises.unlink(filePath);
          deletedCount++;
          console.log(`[Location Cleanup] Đã dọn dẹp ảnh địa danh rác: ${file}`);

          // Xóa đồng thời bản sao tương ứng trong frontend/dist/images nếu tồn tại
          if (fs.existsSync(distImagesDir)) {
            const distFilePath = path.join(distImagesDir, file);
            if (fs.existsSync(distFilePath)) {
              await fs.promises.unlink(distFilePath).catch(() => {});
            }
          }
        } catch (unlinkErr) {
          // Ghi log lỗi theo từng tệp để không làm gián đoạn quá trình dọn dẹp các tệp tiếp theo
          console.error(`[Location Cleanup] Không thể xóa file ${file}:`, unlinkErr.message);
        }
      }
    }

    // Trả về số lượng tệp ảnh rác đã xóa thành công
    return deletedCount;
  } catch (err) {
    // Ghi log lỗi tổng và trả về 0
    console.error('[Location Cleanup] Lỗi khi dọn dẹp ảnh địa danh:', err.message);
    return 0;
  }
};

// Xuất các hàm dọn dẹp ảnh và hằng số đường dẫn thư mục ảnh
module.exports = {
  deleteLocationImageFile,
  cleanupAllUnusedLocationImages,
  locationImagesDir,
  distImagesDir,
};

