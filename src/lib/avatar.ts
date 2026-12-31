import "server-only";
import { db } from "@/lib/db";
import { avatarFileFromUrl, avatarUrlOf, checkAvatarBytes } from "@/lib/avatar-rules";
import { deleteAvatarFile, saveAvatarFile } from "@/lib/storage";

// Đổi / xóa ảnh đại diện của MỘT người dùng. `userId` luôn lấy từ phiên đăng nhập (không bao giờ từ trình duyệt),
// và đường dẫn lưu vào CSDL luôn do hệ thống sinh, nên không ai đặt được đường dẫn tùy ý cho mình hay cho người khác.

export type SetAvatarResult = { ok: true; url: string } | { ok: false; error: string };

export async function setUserAvatar(userId: string, bytes: Uint8Array): Promise<SetAvatarResult> {
  const check = checkAvatarBytes(bytes);
  if (!check.ok) return check;

  const before = await db.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  if (!before) return { ok: false, error: "Không tìm thấy tài khoản." };

  // Ghi file mới và lưu CSDL xong rồi mới xóa file cũ: lỗi giữa chừng thì ảnh cũ vẫn dùng được.
  const file = await saveAvatarFile(bytes, check.ext);
  const url = avatarUrlOf(file);
  try {
    await db.user.update({ where: { id: userId }, data: { avatarUrl: url } });
  } catch (error) {
    await deleteAvatarFile(file);
    throw error;
  }
  const old = avatarFileFromUrl(before.avatarUrl);
  if (old) await deleteAvatarFile(old);
  return { ok: true, url };
}

export async function clearUserAvatar(userId: string): Promise<void> {
  const before = await db.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
  if (!before) return;
  await db.user.update({ where: { id: userId }, data: { avatarUrl: null } });
  const old = avatarFileFromUrl(before.avatarUrl);
  if (old) await deleteAvatarFile(old);
}
