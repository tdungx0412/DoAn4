"use client";

import { useActionState } from "react";
import { joinClass } from "@/app/actions/classes";
import { FieldErrors, inputClass } from "@/components/field";
import { btnPrimary } from "@/components/ui";

export function JoinClassForm() {
  const [state, action, pending] = useActionState(joinClass, undefined);

  return (
    <form action={action} className="space-y-3">
      <label htmlFor="code" className="block text-sm font-medium">
        Nhập mã lớp do giáo viên cung cấp
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="code"
          name="code"
          required
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          defaultValue={state?.values?.code}
          placeholder="Ví dụ: K7P2QX"
          className={`${inputClass} font-mono uppercase tracking-widest sm:max-w-xs`}
        />
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Đang xử lý..." : "Vào lớp"}
        </button>
      </div>
      <FieldErrors errors={state?.errors?.code} />
      {state?.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
