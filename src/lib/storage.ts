import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { IMAGE_FILE_PATTERN } from "@/lib/image-validate";

// Lưu ảnh ở thư mục `uploads/` cạnh dự án (đã bỏ qua trong Git) và phục vụ qua /api/uploads/[name].
// Khi deploy lên Vercel (hệ thống file chỉ đọc) cần thay bằng kho lưu trữ ngoài (Giai đoạn 7);
// chỉ hai hàm dưới đây phải đổi, phần còn lại của ứng dụng không cần sửa.
const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export async function saveImage(bytes: Uint8Array, ext: "png" | "jpg" | "webp"): Promise<string> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  return name;
}

// Ảnh đại diện nằm ở thư mục con riêng: đường /api/uploads (công khai) không đọc tới được, chỉ /api/avatars (phải đăng nhập).
const AVATAR_DIR = path.join(UPLOAD_DIR, "avatars");

export async function saveAvatarFile(bytes: Uint8Array, ext: "png" | "jpg" | "webp"): Promise<string> {
  await mkdir(AVATAR_DIR, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(AVATAR_DIR, name), bytes);
  return name;
}

export async function readAvatarFile(name: string): Promise<Buffer | null> {
  if (!IMAGE_FILE_PATTERN.test(name)) return null;
  try {
    return await readFile(path.join(AVATAR_DIR, name));
  } catch {
    return null;
  }
}

/** Xóa file ảnh đại diện cũ. Không có file hoặc tên không hợp lệ thì bỏ qua (không ném lỗi). */
export async function deleteAvatarFile(name: string): Promise<void> {
  if (!IMAGE_FILE_PATTERN.test(name)) return;
  try {
    await unlink(path.join(AVATAR_DIR, name));
  } catch {
    /* đã mất từ trước: không sao */
  }
}

/** Trả về nội dung ảnh, hoặc null nếu tên không hợp lệ hoặc không có file. */
export async function readImage(name: string): Promise<Buffer | null> {
  // Chỉ nhận đúng mẫu UUID.đuôi, chặn mọi cách chui ra ngoài thư mục (../, đường dẫn tuyệt đối...).
  if (!IMAGE_FILE_PATTERN.test(name)) return null;
  try {
    return await readFile(path.join(UPLOAD_DIR, name));
  } catch {
    return null;
  }
}
