"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword } from "@/app/actions/password-reset";
import { Field } from "@/components/field";
import { alertError, alertSuccess, btnPrimary, textLink } from "@/components/ui";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);

  if (state?.ok) {
    return (
      <div className="space-y-4">
        <p role="status" className={alertSuccess}>
          {state.message}
        </p>
        <Link href="/login" className={`${btnPrimary} w-full`}>
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state?.message && (
        <p role="alert" className={alertError}>
          {state.message}{" "}
          <Link href="/forgot-password" className={textLink}>
            Xin liên kết mới
          </Link>
        </p>
      )}
      <Field label="Mật khẩu mới (ít nhất 8 ký tự, gồm chữ và số)" name="newPassword" type="password" autoComplete="new-password" errors={state?.errors?.newPassword} />
      <Field label="Nhập lại mật khẩu mới" name="confirmPassword" type="password" autoComplete="new-password" errors={state?.errors?.confirmPassword} />
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Đang lưu..." : "Đặt lại mật khẩu"}
      </button>
    </form>
  );
}
