"use client";

import { startTransition, useActionState, useState } from "react";
import type { QuestionFormState } from "@/app/actions/questions";
import { FieldErrors, inputClass } from "@/components/field";
import { ImageUploader } from "@/components/image-uploader";
import { MathText } from "@/components/math-text";
import { btnPrimary } from "@/components/ui";
import {
  LEVEL_LABEL,
  QUESTION_LEVELS,
  QUESTION_TYPES,
  SINGLE_LABELS,
  TF_LABELS,
  TYPE_LABEL,
  type QuestionLevel,
  type QuestionType,
} from "@/lib/question-schemas";

export type QuestionInitial = {
  subjectId: string;
  type: QuestionType;
  content: string;
  imageUrl: string;
  explanation: string;
  topic: string;
  level: QuestionLevel;
  correctText: string;
  options: { label: string; content: string; isCorrect: boolean }[];
};

export function QuestionForm({
  action,
  subjects,
  initial,
  submitLabel,
}: {
  action: (state: QuestionFormState, formData: FormData) => Promise<QuestionFormState>;
  subjects: { id: string; name: string }[];
  initial?: QuestionInitial;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [type, setType] = useState<QuestionType>(initial?.type ?? "SINGLE_CHOICE");
  const [content, setContent] = useState(initial?.content ?? "");
  const [explanation, setExplanation] = useState(initial?.explanation ?? "");

  const errors = state?.errors ?? {};
  const opt = (label: string) => initial?.options.find((o) => o.label === label);

  // Gửi bằng onSubmit thay vì `action={...}` để React KHÔNG xóa trắng form khi có lỗi:
  // giáo viên soạn dài mà bị báo thiếu một ô thì không phải gõ lại từ đầu.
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
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Câu hỏi chưa hợp lệ, hãy xem các ô được báo lỗi bên dưới.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="type" className="mb-1 block text-sm font-medium">
            Dạng câu hỏi
          </label>
          <select
            id="type"
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value as QuestionType)}
            className={inputClass}
          >
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
          <FieldErrors errors={errors.type} />
        </div>
        <div>
          <label htmlFor="subjectId" className="mb-1 block text-sm font-medium">
            Môn
          </label>
          <select id="subjectId" name="subjectId" defaultValue={initial?.subjectId ?? ""} className={inputClass}>
            <option value="" disabled>
              Chọn môn
            </option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <FieldErrors errors={errors.subjectId} />
        </div>
        <div>
          <label htmlFor="level" className="mb-1 block text-sm font-medium">
            Mức độ
          </label>
          <select id="level" name="level" defaultValue={initial?.level ?? "THONG_HIEU"} className={inputClass}>
            {QUESTION_LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABEL[l]}
              </option>
            ))}
          </select>
          <FieldErrors errors={errors.level} />
        </div>
        <div>
          <label htmlFor="topic" className="mb-1 block text-sm font-medium">
            Chuyên đề (không bắt buộc)
          </label>
          <input
            id="topic"
            name="topic"
            defaultValue={initial?.topic ?? ""}
            placeholder="Ví dụ: Hàm số, Dao động cơ"
            className={inputClass}
          />
          <FieldErrors errors={errors.topic} />
        </div>
      </div>

      <div>
        <label htmlFor="content" className="mb-1 block text-sm font-medium">
          Nội dung câu hỏi
        </label>
        <textarea
          id="content"
          name="content"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          aria-invalid={errors.content ? true : undefined}
          className={inputClass}
        />
        <p className="mt-1 text-sm text-slate-500">
          Viết công thức trong dấu đô la: <code>$x^2 + 1$</code>, hoặc <code>$$\frac&#123;a&#125;&#123;b&#125;$$</code> để
          đặt riêng dòng.
        </p>
        <FieldErrors errors={errors.content} />
        {content.trim() && (
          <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
            <span className="mb-1 block text-xs font-medium uppercase text-slate-500">Xem trước</span>
            <MathText text={content} />
          </div>
        )}
      </div>

      <ImageUploader initialUrl={initial?.imageUrl} />
      <FieldErrors errors={errors.imageUrl} />

      {type === "SINGLE_CHOICE" && (
        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-medium">Các phương án (chọn nút tròn ở đáp án đúng)</legend>
          {SINGLE_LABELS.map((label) => (
            <div key={label}>
              <div className="flex items-center gap-3">
                <input
                  type="radio"
                  name="correct"
                  value={label}
                  defaultChecked={opt(label)?.isCorrect}
                  aria-label={`Đáp án ${label} là đúng`}
                  className="size-5"
                />
                <span className="w-5 font-semibold">{label}.</span>
                <input
                  name={`option_${label}`}
                  defaultValue={opt(label)?.content ?? ""}
                  aria-label={`Nội dung phương án ${label}`}
                  aria-invalid={errors[`option_${label}`] ? true : undefined}
                  className={inputClass}
                />
              </div>
              <FieldErrors errors={errors[`option_${label}`]} />
            </div>
          ))}
          <FieldErrors errors={errors.correct} />
        </fieldset>
      )}

      {type === "TRUE_FALSE" && (
        <fieldset className="space-y-4">
          <legend className="mb-1 text-sm font-medium">4 ý, mỗi ý chọn Đúng hoặc Sai</legend>
          {TF_LABELS.map((label) => {
            const initialChoice = opt(label);
            return (
              <div key={label}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <div className="flex flex-1 items-center gap-3">
                    <span className="w-5 font-semibold">{label})</span>
                    <input
                      name={`tf_${label}`}
                      defaultValue={initialChoice?.content ?? ""}
                      aria-label={`Nội dung ý ${label}`}
                      aria-invalid={errors[`tf_${label}`] ? true : undefined}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex gap-4 pl-8 sm:pl-0">
                    <label className="flex min-h-11 items-center gap-1.5">
                      <input
                        type="radio"
                        name={`tfCorrect_${label}`}
                        value="true"
                        defaultChecked={initialChoice?.isCorrect === true}
                      />
                      Đúng
                    </label>
                    <label className="flex min-h-11 items-center gap-1.5">
                      <input
                        type="radio"
                        name={`tfCorrect_${label}`}
                        value="false"
                        defaultChecked={initialChoice !== undefined && initialChoice.isCorrect === false}
                      />
                      Sai
                    </label>
                  </div>
                </div>
                <FieldErrors errors={errors[`tf_${label}`]} />
                <FieldErrors errors={errors[`tfCorrect_${label}`]} />
              </div>
            );
          })}
        </fieldset>
      )}

      {type === "SHORT_ANSWER" && (
        <div>
          <label htmlFor="correctText" className="mb-1 block text-sm font-medium">
            Đáp án đúng (một số)
          </label>
          <input
            id="correctText"
            name="correctText"
            defaultValue={initial?.correctText ?? ""}
            inputMode="decimal"
            placeholder="Ví dụ: 12 hoặc -3,5"
            aria-invalid={errors.correctText ? true : undefined}
            className={`${inputClass} sm:max-w-xs`}
          />
          <p className="mt-1 text-sm text-slate-500">
            Học sinh gõ 1,5 hay 1.50 đều được tính là đúng nếu giá trị bằng nhau.
          </p>
          <FieldErrors errors={errors.correctText} />
        </div>
      )}

      <div>
        <label htmlFor="explanation" className="mb-1 block text-sm font-medium">
          Giải thích đáp án (không bắt buộc)
        </label>
        <textarea
          id="explanation"
          name="explanation"
          rows={3}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-sm text-slate-500">
          Nếu bài giao bật xáo trộn đáp án, thứ tự A, B, C, D của học sinh sẽ khác bản gốc. Hãy nêu nội dung đáp án thay vì chữ cái (viết &quot;vì x² = 9&quot; chứ không viết &quot;chọn B&quot;).
        </p>
        <FieldErrors errors={errors.explanation} />
        {explanation.trim() && (
          <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
            <span className="mb-1 block text-xs font-medium uppercase text-slate-500">Xem trước giải thích</span>
            <MathText text={explanation} />
          </div>
        )}
      </div>

      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Đang lưu..." : submitLabel}
      </button>
    </form>
  );
}
