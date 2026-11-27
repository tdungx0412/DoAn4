"use client";

import { useActionState } from "react";
import type { ClassFormState } from "@/lib/class-schemas";
import { Field, FieldErrors, inputClass } from "@/components/field";
import { btnPrimary } from "@/components/ui";

type Defaults = {
  name?: string;
  schoolYear?: string;
  subjectId?: string;
  autoApprove?: boolean;
  joinEnabled?: boolean;
};

export function ClassForm({
  action,
  subjects,
  defaults = {},
  submitLabel,
}: {
  action: (state: ClassFormState, formData: FormData) => Promise<ClassFormState>;
  subjects: { id: string; name: string }[];
  defaults?: Defaults;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values;

  return (
    <form action={formAction} className="space-y-4">
      {state?.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.message}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Đã lưu thay đổi.
        </p>
      )}

      <Field label="Tên lớp" name="name" defaultValue={v?.name ?? defaults.name} errors={state?.errors?.name} placeholder="Ví dụ: 12A1 – Toán" />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Năm học (không bắt buộc)"
          name="schoolYear"
          required={false}
          defaultValue={v?.schoolYear ?? defaults.schoolYear}
          errors={state?.errors?.schoolYear}
          placeholder="2026-2027"
        />
        <div>
          <label htmlFor="subjectId" className="mb-1 block text-sm font-medium">
            Môn (không bắt buộc)
          </label>
          <select id="subjectId" name="subjectId" defaultValue={v?.subjectId ?? defaults.subjectId ?? ""} className={inputClass}>
            <option value="">Không chọn</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <FieldErrors errors={state?.errors?.subjectId} />
        </div>
      </div>

      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="joinEnabled" defaultChecked={defaults.joinEnabled ?? true} className="size-4" />
        <span>Cho phép học sinh vào lớp bằng mã</span>
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="autoApprove" defaultChecked={defaults.autoApprove ?? true} className="size-4" />
        <span>Tự động duyệt (bỏ chọn nếu muốn tự duyệt từng học sinh)</span>
      </label>

      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : submitLabel}
      </button>
    </form>
  );
}
