"use client";

import Link from "next/link";
import { useActionState } from "react";
import { register } from "@/app/actions/auth";
import { Field } from "@/components/field";
import { withNext } from "@/lib/safe-redirect";

export function RegisterForm({ next }: { next: string | null }) {
  const [state, action, pending] = useActionState(register, undefined);

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {state?.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.message}
        </p>
      )}
      <Field label="Họ và tên" name="name" autoComplete="name" defaultValue={state?.values?.name} errors={state?.errors?.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} errors={state?.errors?.email} />
      <Field
        label="Mật khẩu (ít nhất 8 ký tự, gồm chữ và số)"
        name="password"
        type="password"
        autoComplete="new-password"
        errors={state?.errors?.password}
      />

      <fieldset>
        <legend className="mb-1 text-sm font-medium">Bạn là</legend>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 has-checked:border-primary has-checked:ring-2 has-checked:ring-primary/30">
            <input type="radio" name="role" value="STUDENT" defaultChecked={state?.values?.role !== "TEACHER"} />
            Học sinh
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 has-checked:border-primary has-checked:ring-2 has-checked:ring-primary/30">
            <input type="radio" name="role" value="TEACHER" defaultChecked={state?.values?.role === "TEACHER"} />
            Giáo viên
          </label>
        </div>
        {state?.errors?.role?.map((message) => (
          <p key={message} className="mt-1 text-sm text-red-600">
            {message}
          </p>
        ))}
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-lg bg-accent px-4 py-2.5 font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Đã có tài khoản?{" "}
        <Link href={withNext("/login", next)} className="font-medium text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
