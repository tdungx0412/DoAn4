import Link from "next/link";
import { AuthCard } from "@/components/field";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { alertError, btnPrimary } from "@/components/ui";
import { db } from "@/lib/db";
import { hashResetToken, isResetTokenShape, resetTokenState } from "@/lib/password-reset";

// Mã nằm trong địa chỉ trang: không gửi địa chỉ này sang trang khác qua header Referer.
export const metadata = { title: "Đặt lại mật khẩu | Luyện thi THPT", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.token) ? sp.token[0] : sp.token;
  const token = raw && isResetTokenShape(raw) ? raw : null;

  let valid = false;
  if (token) {
    const row = await db.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
      select: { expiresAt: true, usedAt: true },
    });
    valid = resetTokenState(row, new Date()) === "valid";
  }

  if (!token || !valid) {
    return (
      <AuthCard title="Liên kết không dùng được">
        <div className="space-y-4">
          <p role="alert" className={alertError}>
            Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được dùng. Hãy xin một liên kết mới.
          </p>
          <Link href="/forgot-password" className={`${btnPrimary} w-full`}>
            Xin liên kết mới
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Đặt mật khẩu mới">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
