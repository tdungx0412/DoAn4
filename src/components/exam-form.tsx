"use client";

import { useActionState } from "react";
import type { ExamFormState } from "@/app/actions/exams";
import { Field, FieldErrors, inputClass } from "@/components/field";
import { btnPrimary } from "@/components/ui";

export function ExamForm({
  action,
  subjects,
  defaults = {},
  submitLabel,
}: {
  action: (state: ExamFormState, formData: FormData) => Promise<ExamFormState>;
  /** Có thì hiện ô chọn môn (chỉ khi tạo đề mới; môn không đổi được sau đó). */
  subjects?: { id: string; name: string }[];
  defaults?: { title?: string; description?: string };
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

      <Field label="Tên đề" name="title" defaultValue={v?.title ?? defaults.title} errors={state?.errors?.title} placeholder="Ví dụ: Toán – Đề thử số 1" />

      {subjects && (
        <div>
          <label htmlFor="subjectId" className="mb-1 block text-sm font-medium">
            Môn (không đổi được sau khi tạo)
          </label>
          <select id="subjectId" name="subjectId" defaultValue={v?.subjectId ?? ""} className={inputClass}>
            <option value="" disabled>
              Chọn môn
            </option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <FieldErrors errors={state?.errors?.subjectId} />
        </div>
      )}

      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium">
          Mô tả (không bắt buộc)
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={v?.description ?? defaults.description}
          className={inputClass}
        />
        <FieldErrors errors={state?.errors?.description} />
      </div>

      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : submitLabel}
      </button>
    </form>
  );
}
