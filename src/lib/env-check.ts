// Kiểm tra cấu hình khi máy chủ khởi động, để lỗi thiếu hoặc sai cấu hình hiện ra NGAY với lời nhắc rõ ràng,
// thay vì lỗi khó hiểu ở lần đăng nhập hay truy vấn đầu tiên.

const PLACEHOLDER_DB = "MAT_KHAU_MYSQL_CUA_BAN";
const PLACEHOLDER_SECRET = "doi-thanh-chuoi-ngau-nhien-dai";

/** Trả về danh sách vấn đề của cấu hình (rỗng nghĩa là ổn). `production` yêu cầu khóa bí mật mạnh hơn. */
export function checkEnv(env: Record<string, string | undefined>, production: boolean): string[] {
  const problems: string[] = [];

  const db = env.DATABASE_URL;
  if (!db) problems.push("Thiếu DATABASE_URL trong file .env (xem .env.example).");
  else if (!/^mysql:\/\//.test(db)) problems.push('DATABASE_URL phải bắt đầu bằng "mysql://".');
  else if (db.includes(PLACEHOLDER_DB)) problems.push("DATABASE_URL vẫn là giá trị mẫu: hãy thay MAT_KHAU_MYSQL_CUA_BAN bằng mật khẩu MySQL thật.");

  const secret = env.SESSION_SECRET;
  const minLength = production ? 32 : 16;
  if (!secret) problems.push("Thiếu SESSION_SECRET trong file .env.");
  else if (secret === PLACEHOLDER_SECRET) problems.push("SESSION_SECRET vẫn là giá trị mẫu: hãy tạo chuỗi ngẫu nhiên (xem README).");
  else if (secret.length < minLength) problems.push(`SESSION_SECRET quá ngắn (cần ít nhất ${minLength} ký tự${production ? " khi chạy bản thật" : ""}).`);

  return problems;
}

/**
 * Cookie đăng nhập có cờ `Secure` hay không. Mặc định: bật ở bản thật (trình duyệt chỉ gửi cookie qua HTTPS hoặc localhost).
 * `COOKIE_SECURE=false` tắt cờ này để máy khác trong mạng LAN dùng được qua http://IP:3000 (chỉ dùng khi demo trong mạng nội bộ).
 */
export function cookieSecure(env: Record<string, string | undefined>): boolean {
  const flag = env.COOKIE_SECURE?.trim().toLowerCase();
  if (flag === "false") return false;
  if (flag === "true") return true;
  return env.NODE_ENV === "production";
}
