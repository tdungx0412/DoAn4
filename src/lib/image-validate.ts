export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

export type ImageKind = { ext: "png" | "jpg" | "webp"; mime: string };

/**
 * Nhận diện ảnh theo nội dung thật của file (magic bytes),
 * không tin tên file hay Content-Type do trình duyệt gửi.
 */
export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  const startsWith = (sig: number[], offset = 0) =>
    bytes.length >= offset + sig.length && sig.every((b, i) => bytes[offset + i] === b);

  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { ext: "png", mime: "image/png" };
  if (startsWith([0xff, 0xd8, 0xff])) return { ext: "jpg", mime: "image/jpeg" };
  // WebP: "RIFF" .... "WEBP"
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

/** Đường dẫn ảnh hợp lệ do hệ thống tự sinh (UUID + đuôi cho phép). */
export const IMAGE_URL_PATTERN = /^\/api\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

export const IMAGE_FILE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

/** Phần thừa của multipart (ranh giới, tên trường) so với kích thước file. */
export const MULTIPART_OVERHEAD = 16 * 1024;

/**
 * Kiểm tra header Content-Length của yêu cầu tải ảnh, TRƯỚC khi đọc nội dung.
 * Thiếu header (gửi kiểu "chunked") thì từ chối: khi đó không biết trước kích thước và việc đọc form
 * sẽ gom toàn bộ body vào bộ nhớ. Có header thì máy chủ HTTP chỉ đọc đúng chừng đó byte.
 */
export function checkUploadLength(raw: string | null): "ok" | "missing" | "too-large" {
  if (raw === null || !/^\d+$/.test(raw.trim())) return "missing";
  return Number(raw.trim()) > MAX_IMAGE_BYTES + MULTIPART_OVERHEAD ? "too-large" : "ok";
}
