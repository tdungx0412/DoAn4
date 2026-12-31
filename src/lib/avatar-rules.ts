import { detectImageKind, IMAGE_FILE_PATTERN } from "@/lib/image-validate";

// Quy tắc ảnh đại diện (hàm thuần, không đụng CSDL hay ổ đĩa).
// Trình duyệt đã cắt ảnh vuông 256x256 nên file thường chỉ vài chục KB; giới hạn ở đây là lưới an toàn phía máy chủ.

export const MAX_AVATAR_BYTES = 512 * 1024;

export type AvatarCheck = { ok: true; ext: "png" | "jpg" | "webp" } | { ok: false; error: string };

/** Kiểm tra nội dung file gửi lên: không rỗng, không quá lớn, đúng là PNG/JPG/WebP theo nội dung thật (không nhận SVG). */
export function checkAvatarBytes(bytes: Uint8Array): AvatarCheck {
  if (bytes.length === 0) return { ok: false, error: "Hãy chọn một file ảnh." };
  if (bytes.length > MAX_AVATAR_BYTES) return { ok: false, error: "Ảnh quá lớn (tối đa 512 KB sau khi cắt)." };
  const kind = detectImageKind(bytes);
  if (!kind) return { ok: false, error: "Chỉ nhận ảnh PNG, JPG hoặc WebP." };
  return { ok: true, ext: kind.ext };
}

const PREFIX = "/api/avatars/";

export const avatarUrlOf = (fileName: string) => `${PREFIX}${fileName}`;

/** Tên file từ đường dẫn ảnh đại diện; null nếu không phải đường dẫn do hệ thống sinh (chặn mọi chuỗi tùy ý). */
export function avatarFileFromUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(PREFIX)) return null;
  const name = url.slice(PREFIX.length);
  return IMAGE_FILE_PATTERN.test(name) ? name : null;
}

/** Chữ cái cuối của tên (người Việt gọi tên cuối), để vẽ hình đại diện khi chưa có ảnh. */
export function initialOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const last = words[words.length - 1] ?? "?";
  return Array.from(last)[0]?.toLocaleUpperCase("vi") ?? "?";
}
