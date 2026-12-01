"use client";

import { startTransition, useActionState } from "react";
import type { AssignmentFormState } from "@/app/actions/assignments";
import { FieldErrors, inputClass } from "@/components/field";
import { btnPrimary } from "@/components/ui";
import { MAX_ATTEMPTS, MAX_DURATION_MIN, MIN_DURATION_MIN, SHOW_ANSWERS, SHOW_ANSWERS_LABEL } from "@/lib/assignment-schemas";

type ExamOption = { id: string; title: string; subjectName: string; questionCount: number };
type ClassOption = { id: string; name: string; schoolYear: string | null };

export function AssignmentForm({
  action,
  exams,
  classes,
  defaultExamId,
}: {
  action: (state: AssignmentFormState, formData: FormData) => Promise<AssignmentFormState>;
  exams: ExamOption[];
  classes: ClassOption[];
  defaultExamId?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const errors = state?.errors ?? {};

  // Gửi bằng onSubmit để React không xóa trắng form khi có lỗi (nhiều ô, gõ lại rất bất tiện).
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {state?.message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div>
        <label htmlFor="examId" className="mb-1 block text-sm font-medium">
          Đề thi
        </label>
        <select id="examId" name="examId" defaultValue={defaultExamId ?? ""} className={inputClass}>
          <option value="" disabled>
            Chọn đề
          </option>
          {exams.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} ({e.subjectName}, {e.questionCount} câu)
            </option>
          ))}
        </select>
        <FieldErrors errors={errors.examId} />
        {exams.length === 0 && <p className="mt-1 text-sm text-slate-600">Bạn chưa có đề nào có câu hỏi để giao.</p>}
      </div>

      <div>
        <label htmlFor="classId" className="mb-1 block text-sm font-medium">
          Giao cho
        </label>
        <select id="classId" name="classId" defaultValue="open" className={inputClass}>
          <option value="open">Mở cho mọi người có mã (không cần vào lớp)</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Lớp {c.name}
              {c.schoolYear ? ` (${c.schoolYear})` : ""}, chỉ thành viên lớp được làm
            </option>
          ))}
        </select>
        <FieldErrors errors={errors.classId} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="openAt" className="mb-1 block text-sm font-medium">
            Giờ mở (không bắt buộc)
          </label>
          <input id="openAt" name="openAt" type="datetime-local" className={inputClass} />
          <FieldErrors errors={errors.openAt} />
        </div>
        <div>
          <label htmlFor="closeAt" className="mb-1 block text-sm font-medium">
            Giờ đóng (không bắt buộc)
          </label>
          <input id="closeAt" name="closeAt" type="datetime-local" className={inputClass} />
          <FieldErrors errors={errors.closeAt} />
        </div>
      </div>
      <p className="-mt-3 text-sm text-slate-500">Giờ tính theo giờ Việt Nam. Để trống nếu muốn mở ngay và không tự đóng.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="durationMin" className="mb-1 block text-sm font-medium">
            Thời gian làm bài (phút)
          </label>
          <input
            id="durationMin"
            name="durationMin"
            type="number"
            inputMode="numeric"
            min={MIN_DURATION_MIN}
            max={MAX_DURATION_MIN}
            defaultValue={45}
            className={inputClass}
          />
          <FieldErrors errors={errors.durationMin} />
        </div>
        <div>
          <label htmlFor="maxAttempts" className="mb-1 block text-sm font-medium">
            Số lần làm tối đa
          </label>
          <input
            id="maxAttempts"
            name="maxAttempts"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_ATTEMPTS}
            defaultValue={1}
            className={inputClass}
          />
          <FieldErrors errors={errors.maxAttempts} />
        </div>
      </div>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-sm font-medium">Xáo trộn</legend>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="shuffleQuestions" className="size-4" />
          <span>Xáo trộn thứ tự câu hỏi (mỗi học sinh một thứ tự)</span>
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="shuffleOptions" className="size-4" />
          <span>Xáo trộn thứ tự đáp án A, B, C, D</span>
        </label>
      </fieldset>

      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="showLeaderboard" defaultChecked className="size-4" />
        <span>Hiện bảng xếp hạng cho học sinh (top 10 và hạng của mỗi bạn)</span>
      </label>

      <div>
        <label htmlFor="showAnswers" className="mb-1 block text-sm font-medium">
          Hiện đáp án cho học sinh
        </label>
        <select id="showAnswers" name="showAnswers" defaultValue="AFTER_SUBMIT" className={inputClass}>
          {SHOW_ANSWERS.map((m) => (
            <option key={m} value={m}>
              {SHOW_ANSWERS_LABEL[m]}
            </option>
          ))}
        </select>
        <FieldErrors errors={errors.showAnswers} />
      </div>

      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang tạo..." : "Tạo bài giao"}
      </button>
    </form>
  );
}
