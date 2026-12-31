"use client";

import { startTransition, useActionState } from "react";
import type { AssignmentEditState } from "@/app/actions/assignments";
import { FieldErrors, inputClass } from "@/components/field";
import { alertError, alertSuccess, alertWarn, btnPrimary } from "@/components/ui";
import { MAX_ATTEMPTS } from "@/lib/assignment-labels";

export function AssignmentEditForm({
  action,
  defaults,
  warnReopen,
}: {
  action: (state: AssignmentEditState, formData: FormData) => Promise<AssignmentEditState>;
  /** Giờ VN dạng "2026-12-01T07:00" hoặc "" nếu không đặt. */
  defaults: { openAt: string; closeAt: string; maxAttempts: number };
  /** Bài đang đóng và có hiện đáp án: gia hạn là mở lại, học sinh có thể đã xem đáp án. */
  warnReopen: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const errors = state?.errors ?? {};

  // Gửi bằng onSubmit để React không đặt lại các ô về giá trị cũ khi có lỗi.
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {state?.message && (
        <p role="alert" className={alertError}>
          {state.message}
        </p>
      )}
      {state?.ok && (
        <p role="status" className={alertSuccess}>
          Đã lưu thay đổi.
        </p>
      )}
      {warnReopen && (
        <p className={alertWarn}>
          Bài này đang đóng. Nếu bạn gia hạn (mở lại) mà bài đã hiện đáp án, học sinh có thể đã xem đáp án trước khi làm lại.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-openAt" className="mb-1 block text-sm font-medium">
            Giờ mở
          </label>
          <input id="edit-openAt" name="openAt" type="datetime-local" defaultValue={defaults.openAt} className={inputClass} />
          <FieldErrors errors={errors.openAt} />
        </div>
        <div>
          <label htmlFor="edit-closeAt" className="mb-1 block text-sm font-medium">
            Giờ đóng
          </label>
          <input id="edit-closeAt" name="closeAt" type="datetime-local" defaultValue={defaults.closeAt} className={inputClass} />
          <FieldErrors errors={errors.closeAt} />
        </div>
      </div>
      <p className="-mt-2 text-sm text-slate-500">Giờ Việt Nam. Xóa trống để bỏ giới hạn. Lượt đang làm giữ nguyên hạn nộp đã tính lúc bắt đầu.</p>

      <div className="max-w-48">
        <label htmlFor="edit-maxAttempts" className="mb-1 block text-sm font-medium">
          Số lần làm tối đa
        </label>
        <input
          id="edit-maxAttempts"
          name="maxAttempts"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_ATTEMPTS}
          defaultValue={defaults.maxAttempts}
          className={inputClass}
        />
        <FieldErrors errors={errors.maxAttempts} />
      </div>

      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : "Lưu thay đổi"}
      </button>
    </form>
  );
}
