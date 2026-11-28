"use client";

import { useActionState } from "react";
import { changePassword, updateProfile } from "@/app/actions/account";
import { Field } from "@/components/field";
import { btnPrimary } from "@/components/ui";

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);

  return (
    <form action={action} className="space-y-4">
      {state?.ok && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Đã lưu họ tên.
        </p>
      )}
      <Field label="Họ và tên" name="name" autoComplete="name" defaultValue={state?.values?.name ?? name} errors={state?.errors?.name} />
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : "Lưu họ tên"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);

  return (
    <form action={action} className="space-y-4">
      {state?.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
        >
          {state.message}
        </p>
      )}
      <Field
        label="Mật khẩu hiện tại"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        errors={state?.errors?.currentPassword}
      />
      <Field
        label="Mật khẩu mới (ít nhất 8 ký tự, gồm chữ và số)"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        errors={state?.errors?.newPassword}
      />
      <Field
        label="Nhập lại mật khẩu mới"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        errors={state?.errors?.confirmPassword}
      />
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>
    </form>
  );
}
