"use server";

import { compare, hash } from "bcryptjs";
import * as z from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { ChangePasswordSchema, ProfileSchema, type AccountFormState } from "@/lib/definitions";
import { limiter, RULES, tooManyMessage } from "@/lib/rate-limit";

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
  const gate = limiter.check(gateKey, RULES.passwordChange);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs) };

  const parsed = ChangePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  const correct = row ? await compare(parsed.data.currentPassword, row.passwordHash) : false;
  if (!correct) {
    limiter.record(gateKey, RULES.passwordChange);
    return { errors: { currentPassword: ["Mật khẩu hiện tại không đúng."] } };
  }

  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hash(parsed.data.newPassword, BCRYPT_COST) } });
  limiter.reset(gateKey);
  return { ok: true, message: "Đã đổi mật khẩu." };
}
