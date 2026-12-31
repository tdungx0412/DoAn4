"use client";

import { useActionState } from "react";
import { startAttemptAction } from "@/app/actions/attempts";
import { alertError, btnPrimary } from "@/components/ui";

/** Nút bắt đầu hoặc làm tiếp. Nếu máy chủ từ chối thì hiện lý do ngay dưới nút. */
export function StartAttemptForm({ assignmentId, label }: { assignmentId: string; label: string }) {
  const [state, action, pending] = useActionState(startAttemptAction.bind(null, assignmentId), undefined);

  return (
    <form action={action} className="space-y-3">
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang vào bài..." : label}
      </button>
      {state?.message && (
        <p role="alert" className={alertError}>
          {state.message}
        </p>
      )}
    </form>
  );
}
