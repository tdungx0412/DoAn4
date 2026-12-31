import { createHash, randomBytes } from "node:crypto";

// Hàm thuần cho chức năng quên mật khẩu (không đọc CSDL, không gửi thư) để test kỹ được.

/** Mã đặt lại mật khẩu sống 30 phút. */
export const RESET_TOKEN_TTL_MS = 30 * 60_000;

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/; // 32 byte ngẫu nhiên đổi sang base64url = 43 ký tự

/** Mã gửi trong thư: 32 byte ngẫu nhiên. CSDL chỉ lưu bản băm của nó (xem hashResetToken). */
export function generateResetToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256: mã đã dài và ngẫu nhiên nên không cần bcrypt; băm để lộ CSDL cũng không dùng được mã. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Chặn chuỗi sai dạng ngay từ đầu, trước khi truy vấn CSDL. */
export function isResetTokenShape(token: string): boolean {
  return TOKEN_SHAPE.test(token);
}

export type ResetTokenState = "valid" | "missing" | "expired" | "used";

export function resetTokenState(row: { expiresAt: Date; usedAt: Date | null } | null, now: Date): ResetTokenState {
  if (!row) return "missing";
  if (row.usedAt) return "used";
  if (row.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}

/** Liên kết trong thư. Gốc lấy từ cấu hình APP_URL, không bao giờ từ header của yêu cầu (chống giả mạo Host). */
export function buildResetLink(appUrl: string, token: string): string {
  return `${appUrl.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
}

/**
 * Phiên đăng nhập (JWT, không lưu ở máy chủ) cấp TRƯỚC lúc đổi mật khẩu thì vô hiệu.
 * `iatSeconds` là thời điểm cấp phiên (giây). Cùng giây với lúc đổi thì giữ, để đăng nhập ngay sau khi đổi vẫn dùng được.
 */
export function isSessionRevoked(iatSeconds: number | undefined, passwordChangedAt: Date | null): boolean {
  if (!passwordChangedAt) return false;
  if (iatSeconds === undefined) return true;
  return iatSeconds < Math.floor(passwordChangedAt.getTime() / 1000);
}
