"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { Field } from "@/components/field";
import { alertError, btnPrimary, textLink } from "@/components/ui";
import { withNext } from "@/lib/safe-redirect";

export function LoginForm({ next }: { next: string | null }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {state?.message && (
        <p role="alert" className={alertError}>
          {state.message}
        </p>
      )}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} errors={state?.errors?.email} />
      <Field
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="current-password"
        errors={state?.errors?.password}
      />
      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className={textLink}>
          Quên mật khẩu?
        </Link>
      </p>
      <button
        type="submit"
        disabled={pending}
        className={`${btnPrimary} w-full`}
      >
        {pending ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Chưa có tài khoản?{" "}
        <Link href={withNext("/register", next)} className={textLink}>
          Đăng ký
        </Link>
      </p>
    </form>
  );
}
