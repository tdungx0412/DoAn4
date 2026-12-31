"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "@/app/actions/password-reset";
import { Field } from "@/components/field";
import { alertError, alertSuccess, btnPrimary, textLink } from "@/components/ui";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);

  if (state?.ok) {
    return (
      <div className="space-y-4">
        <p role="status" className={alertSuccess}>
          {state.message}
        </p>
        <p className="text-center text-sm text-slate-600">
          <Link href="/login" className={textLink}>
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state?.message && (
        <p role="alert" className={alertError}>
          {state.message}
        </p>
      )}
      <Field label="Email đã đăng ký" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} errors={state?.errors?.email} />
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Đang gửi..." : "Gửi liên kết đặt lại"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Nhớ ra rồi?{" "}
        <Link href="/login" className={textLink}>
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
