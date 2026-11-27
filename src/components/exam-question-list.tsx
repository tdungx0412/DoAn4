"use client";

import { startTransition, useActionState, useRef } from "react";
import {
  distributeExamPoints,
  moveExamQuestion,
  removeQuestionFromExam,
  saveExamPoints,
} from "@/app/actions/exams";
import { MathText } from "@/components/math-text";
import { btnDanger, btnPrimary, btnSecondary } from "@/components/ui";
import { formatPoints } from "@/lib/format";
import { LEVEL_LABEL, TYPE_LABEL, type QuestionLevel, type QuestionType } from "@/lib/question-schemas";

export type ExamRow = {
  questionId: string;
  points: number;
  type: QuestionType;
  level: QuestionLevel;
  topic: string | null;
  content: string;
  hasImage: boolean;
  deleted: boolean;
};

const smallBtn = "inline-flex size-11 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40";

/** Danh sách câu trong đề: đổi thứ tự, xóa, sửa điểm, chia đều điểm. */
export function ExamQuestionList({ examId, locked, rows }: { examId: string; locked: boolean; rows: ExamRow[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [saveState, saveAction, saving] = useActionState(saveExamPoints.bind(null, examId), undefined);
  const [distState, distAction, distributing] = useActionState(distributeExamPoints.bind(null, examId), undefined);

  const total = Math.round(rows.reduce((s, r) => s + r.points, 0) * 100) / 100;
  const message = saveState?.message ?? distState?.message;
  const ok = (saveState?.ok || distState?.ok) && !message;

  // Gửi bằng onSubmit để React KHÔNG xóa các ô điểm đã gõ khi có ô sai.
  function onSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => saveAction(data));
  }

  if (rows.length === 0) {
    return <p className="text-slate-600">Đề chưa có câu nào. Hãy thêm câu từ ngân hàng câu hỏi.</p>;
  }

  return (
    <form ref={formRef} onSubmit={onSave} className="space-y-4" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          {rows.length} câu · Tổng <span className={total === 10 ? "text-green-700" : "text-amber-700"}>{formatPoints(total)}</span> điểm
        </p>
        {total !== 10 && (
          <p className="text-sm text-slate-500">Điểm sẽ được quy về thang 10 khi chấm bài.</p>
        )}
      </div>

      {message && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </p>
      )}
      {ok && (
        <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Đã lưu điểm.
        </p>
      )}

      <ol className="space-y-3">
        {rows.map((row, i) => {
          const error = saveState?.rowErrors?.[row.questionId];
          return (
            <li key={row.questionId} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-primary px-2 py-0.5 font-semibold text-white">Câu {i + 1}</span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-primary">{TYPE_LABEL[row.type]}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{LEVEL_LABEL[row.level]}</span>
                {row.topic && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{row.topic}</span>}
                {row.hasImage && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">Có ảnh</span>}
                {row.deleted && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-700">Đã xóa khỏi ngân hàng (vẫn nằm trong đề)</span>
                )}
              </div>
              <div className="line-clamp-3">
                <MathText text={row.content} />
              </div>

              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor={`points_${row.questionId}`} className="mb-1 block text-xs font-medium text-slate-600">
                    Điểm
                  </label>
                  {/* key theo giá trị để ô được làm mới khi máy chủ cập nhật điểm (ví dụ sau Chia đều) */}
                  <input
                    key={`${row.questionId}-${row.points}`}
                    id={`points_${row.questionId}`}
                    name={`points_${row.questionId}`}
                    defaultValue={formatPoints(row.points)}
                    inputMode="decimal"
                    disabled={locked}
                    aria-invalid={error ? true : undefined}
                    className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:bg-slate-100"
                  />
                </div>
                {!locked && (
                  <div className="ml-auto flex gap-2">
                    <button
                      type="button"
                      className={smallBtn}
                      aria-label={`Chuyển câu ${i + 1} lên`}
                      disabled={i === 0}
                      onClick={() => startTransition(() => moveExamQuestion(examId, row.questionId, "up"))}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={smallBtn}
                      aria-label={`Chuyển câu ${i + 1} xuống`}
                      disabled={i === rows.length - 1}
                      onClick={() => startTransition(() => moveExamQuestion(examId, row.questionId, "down"))}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() => {
                        if (window.confirm(`Bỏ câu ${i + 1} khỏi đề?`)) {
                          startTransition(() => removeQuestionFromExam(examId, row.questionId));
                        }
                      }}
                    >
                      Bỏ
                    </button>
                  </div>
                )}
              </div>
              {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
            </li>
          );
        })}
      </ol>

      {!locked && (
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? "Đang lưu..." : "Lưu điểm"}
          </button>
          <button
            type="button"
            disabled={distributing}
            className={btnSecondary}
            onClick={() => startTransition(() => distAction(new FormData()))}
          >
            {distributing ? "Đang chia..." : "Chia đều thành 10 điểm"}
          </button>
        </div>
      )}
    </form>
  );
}
