"use client";

import { startTransition, useActionState } from "react";
import type { AdminState } from "@/app/actions/attempt-admin";
import { ConfirmButton } from "@/components/confirm-button";
import { inputClass } from "@/components/field";
import { alertError, alertSuccess, btnDanger, btnSecondary } from "@/components/ui";

type Action = (state: AdminState, formData: FormData) => Promise<AdminState>;

function Message({ state }: { state: AdminState }) {
  if (state?.error)
    return (
      <p role="alert" className={alertError}>
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p role="status" className={alertSuccess}>
        {state.ok}
      </p>
    );
  return null;
}

// Gửi bằng onSubmit để React không đặt lại các ô nhập khi có lỗi.
function useAdminForm(action: Action) {
  const [state, formAction, pending] = useActionState(action, undefined);
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }
  return { state, pending, onSubmit };
}

/** Cấp thêm lượt (và giờ đóng riêng) cho một học sinh. Mở bằng nút "Cấp thêm". */
export function GrantForm({
  action,
  studentId,
  studentName,
  defaults,
}: {
  action: Action;
  studentId: string;
  studentName: string;
  defaults: { extraAttempts: number; closeAt: string };
}) {
  const { state, pending, onSubmit } = useAdminForm(action);
  const id = `grant-${studentId}`;
  return (
    <details className="mt-1 text-sm">
      <summary className="cursor-pointer text-primary hover:underline">
        {defaults.extraAttempts > 0 || defaults.closeAt ? "Sửa phần cấp thêm" : "Cấp thêm lượt"}
      </summary>
      <form onSubmit={onSubmit} className="mt-2 space-y-2 rounded-lg border border-slate-200 p-3" noValidate>
        <input type="hidden" name="studentId" value={studentId} />
        <p className="text-slate-600">
          Cho riêng <span className="font-medium">{studentName}</span>. Số lượt này được cộng vào số lần làm tối đa của bài.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={`${id}-n`} className="mb-1 block font-medium">
              Lượt cộng thêm
            </label>
            <input id={`${id}-n`} name="extraAttempts" type="number" inputMode="numeric" min={0} max={10} defaultValue={defaults.extraAttempts} className={`${inputClass} w-24`} />
          </div>
          <div>
            <label htmlFor={`${id}-t`} className="mb-1 block font-medium">
              Giờ đóng riêng (nếu bài đã đóng)
            </label>
            <input id={`${id}-t`} name="closeAt" type="datetime-local" defaultValue={defaults.closeAt} className={inputClass} />
          </div>
          <button type="submit" disabled={pending} className={`${btnSecondary} min-h-10`}>
            {pending ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
        <p className="text-slate-500">Đặt 0 lượt và xóa giờ đóng riêng để bỏ phần cấp thêm. Giờ Việt Nam.</p>
        <Message state={state} />
      </form>
    </details>
  );
}

/** Cộng thêm phút cho lượt đang làm. */
export function ExtendForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useAdminForm(action);
  return (
    <form onSubmit={onSubmit} className="space-y-2" noValidate>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="extend-min" className="mb-1 block text-sm font-medium">
            Cộng thêm (phút)
          </label>
          <input id="extend-min" name="minutes" type="number" inputMode="numeric" min={1} max={120} defaultValue={10} className={`${inputClass} w-28`} />
        </div>
        <button type="submit" disabled={pending} className={`${btnSecondary} min-h-10`}>
          {pending ? "Đang lưu..." : "Cộng thêm thời gian"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

/** Hủy lượt làm: bắt buộc nhập lý do, có xác nhận. */
export function VoidForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useAdminForm(action);
  return (
    <form onSubmit={onSubmit} className="space-y-2" noValidate>
      <div>
        <label htmlFor="void-reason" className="mb-1 block text-sm font-medium">
          Lý do hủy
        </label>
        <input id="void-reason" name="reason" maxLength={200} placeholder="Ví dụ: rời tab nhiều lần, nghi gian lận" className={inputClass} />
      </div>
      <ConfirmButton
        message="Hủy lượt làm này? Lượt sẽ không được tính điểm và vẫn tính là đã dùng một lượt. Thao tác không hoàn tác được."
        className={btnDanger}
      >
        {pending ? "Đang hủy..." : "Hủy lượt làm này"}
      </ConfirmButton>
      <Message state={state} />
    </form>
  );
}
