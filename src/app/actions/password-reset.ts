"use server";

import { hash } from "bcryptjs";
import * as z from "zod";
import { after } from "next/server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { ForgotPasswordSchema, ResetPasswordSchema, type ResetFormState } from "@/lib/definitions";
import { clientIp, limiter, RULES, tooManyMessage } from "@/lib/rate-limit";
import { buildResetEmail, readMailConfig } from "@/lib/mail-content";
import { sendMail } from "@/lib/mailer";
import { buildResetLink, isResetTokenShape } from "@/lib/password-reset";
import { consumeResetToken, issueResetToken } from "@/lib/password-reset-db";

const BCRYPT_COST = 10;

/** Câu trả lời CHUNG cho mọi email (có hay không có tài khoản) để không ai dò được email nào đã đăng ký. */
const SENT_MESSAGE = "Nếu email này đã đăng ký, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu. Hãy kiểm tra hộp thư (cả mục spam).";
const INVALID_LINK = "Liên kết không hợp lệ hoặc đã hết hạn. Hãy xin liên kết mới.";

/**
 * Bước 1: người dùng nhập email. Luôn trả lời giống nhau. Chỉ khi email có tài khoản mới tạo mã và gửi thư;
 * việc gửi thư chạy SAU khi đã trả lời (after) nên thời gian phản hồi không lộ email có tồn tại hay không.
 */
export async function requestPasswordReset(_state: ResetFormState, formData: FormData): Promise<ResetFormState> {
  const parsed = ForgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };
  const { email } = parsed.data;
  const values = { email };

  // Mọi yêu cầu đều được tính (kể cả email không tồn tại) để giới hạn không lộ tài khoản nào có thật.
  const ipGate = limiter.consume(`reset:ip:${clientIp(await headers())}`, RULES.resetIp);
  if (ipGate.blocked) return { message: tooManyMessage(ipGate.retryAfterMs), values };
  const emailGate = limiter.consume(`reset:email:${email}`, RULES.resetEmail);
  if (emailGate.blocked) return { message: tooManyMessage(emailGate.retryAfterMs), values };

  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (user) {
    const token = await issueResetToken(user.id);

    // Gốc liên kết lấy từ APP_URL; chưa cấu hình thì dùng tạm localhost (chỉ có ý nghĩa ở bản phát triển, nơi thư chỉ được in ra console).
    const appUrl = readMailConfig(process.env)?.appUrl ?? process.env.APP_URL?.trim() ?? "http://localhost:3000";
    const mail = buildResetEmail({ name: user.name, link: buildResetLink(appUrl, token) });
    after(async () => {
      await sendMail({ to: user.email, ...mail });
    });
  }

  return { ok: true, message: SENT_MESSAGE, values };
}

/** Bước 2: đặt mật khẩu mới bằng mã trong thư (dùng một lần; đổi xong thì mọi phiên đăng nhập cũ bị vô hiệu: xem consumeResetToken). */
export async function resetPassword(_state: ResetFormState, formData: FormData): Promise<ResetFormState> {
  const gate = limiter.consume(`reset:submit:${clientIp(await headers())}`, RULES.resetSubmit);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs) };

  const parsed = ResetPasswordSchema.safeParse({
    token: formData.get("token"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    limiter.release(`reset:submit:${clientIp(await headers())}`, gate.ticket); // nhập thiếu/sai định dạng không tính là lần thử
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }
  const { token, newPassword } = parsed.data;
  if (!isResetTokenShape(token)) return { message: INVALID_LINK };

  if (!(await consumeResetToken(token, await hash(newPassword, BCRYPT_COST)))) return { message: INVALID_LINK };
  return { ok: true, message: "Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới." };
}
