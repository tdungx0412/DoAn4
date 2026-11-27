/**
 * Kiểm tra đường dẫn "quay lại sau khi đăng nhập" (tham số ?next=).
 * Chỉ chấp nhận đường dẫn nội bộ của chính trang web này; mọi thứ khác trả về null.
 * Nếu không kiểm tra, kẻ xấu gửi link /login?next=https://trang-gia-mao để lừa người dùng
 * sau khi đăng nhập thật bị chuyển sang trang giả mạo (lỗ hổng open redirect).
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (value === "" || value.length > 300) return null;

  // Phải bắt đầu bằng đúng một dấu "/"; "//host" và "/\host" bị trình duyệt hiểu là trang khác.
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value, "http://localhost");
  } catch {
    return null;
  }
  if (url.origin !== "http://localhost") return null;

  // Không quay lại chính trang đăng nhập/đăng ký (tránh vòng lặp).
  if (url.pathname === "/login" || url.pathname === "/register") return null;

  return url.pathname + url.search;
}

/** Ghép đường dẫn đăng nhập kèm ?next= (đã mã hóa). Không có next hợp lệ thì chỉ trả đường dẫn gốc. */
export function withNext(path: "/login" | "/register", next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
