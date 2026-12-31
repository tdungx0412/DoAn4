"use server";

import { compare, hash } from "bcryptjs";
import * as z from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { ChangePasswordSchema, ProfileSchema, type AccountFormState } from "@/lib/definitions";
import { limiter, RULES, tooManyMessage } from "@/lib/rate-limit";
import { createSession } from "@/lib/session";
import { MAX_AVATAR_BYTES } from "@/lib/avatar-rules";
import { clearUserAvatar, setUserAvatar } from "@/lib/avatar";

const BCRYPT_COST = 10;
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** Sửa họ tên. Email và vai trò không đổi được ở đây (không có trường nào để gửi lên). */
export async function updateProfile(_state: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const user = await requireUser();
  const values = { name: str(formData.get("name")) };

  const parsed = ProfileSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  await db.user.update({ where: { id: user.id }, data: { name: parsed.data.name } });
  revalidatePath("/", "layout");
  return { ok: true, values: { name: parsed.data.name } };
}

/**
 * Đổi mật khẩu: phải nhập đúng mật khẩu hiện tại, kể cả khi đã đăng nhập, để người khác cầm máy
 * đang mở sẵn không đổi được mật khẩu. Nhập sai quá nhiều lần thì bị chặn tạm thời.
 */
export async function changePassword(_state: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const user = await requireUser();

  const gateKey = `pw-change:${user.id}`;
  // Ghi nhận lần thử ngay lúc kiểm tra (xem RateLimiter.consume), không đợi băm xong mới ghi.
  const gate = limiter.consume(gateKey, RULES.passwordChange);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs) };

  const parsed = ChangePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    limiter.release(gateKey, gate.ticket); // nhập thiếu/sai định dạng không phải lần đoán mật khẩu
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  const correct = row ? await compare(parsed.data.currentPassword, row.passwordHash) : false;
  if (!correct) {
    return { errors: { currentPassword: ["Mật khẩu hiện tại không đúng."] } };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hash(parsed.data.newPassword, BCRYPT_COST), passwordChangedAt: new Date() },
  });
  // Phiên ở các máy khác (cấp trước lúc này) bị vô hiệu; cấp phiên mới cho máy đang dùng để không bị đăng xuất.
  await createSession(user.id, user.role);
  limiter.reset(gateKey);
  return { ok: true, message: "Đã đổi mật khẩu." };
}

export type AvatarState = { ok?: boolean; message?: string } | undefined;

/** Đổi ảnh đại diện của CHÍNH mình. Trình duyệt đã cắt vuông; máy chủ kiểm tra lại loại file, dung lượng, số lần đổi. */
export async function updateAvatar(_state: AvatarState, formData: FormData): Promise<AvatarState> {
  const user = await requireUser();

  const gate = limiter.consume(`avatar:${user.id}`, RULES.avatarChange);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs) };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Hãy chọn một file ảnh." };
  // Từ chối theo kích thước khai báo trước khi đọc vào bộ nhớ (kiểm tra lại theo nội dung thật trong setUserAvatar).
  if (file.size > MAX_AVATAR_BYTES) return { message: "Ảnh quá lớn (tối đa 512 KB sau khi cắt)." };

  const result = await setUserAvatar(user.id, new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return { message: result.error };
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã cập nhật ảnh đại diện." };
}

export async function removeAvatar(): Promise<AvatarState> {
  const user = await requireUser();
  const gate = limiter.consume(`avatar:${user.id}`, RULES.avatarChange);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs) };
  await clearUserAvatar(user.id);
  revalidatePath("/", "layout");
  return { ok: true, message: "Đã xóa ảnh đại diện." };
}
