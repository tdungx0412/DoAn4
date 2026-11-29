"use client";

import { useState } from "react";
import { MathHtml } from "@/components/math-html";
import { inputClass } from "@/components/field";
import type { ViewQuestion } from "@/lib/attempt-view";

export type AnswerValue = { selected: unknown; textAnswer: string | null };

/** `debounce` = true khi người dùng đang gõ chữ (đợi một chút mới lưu), false khi bấm chọn (lưu ngay). */
export type OnAnswer = (payload: unknown, opts: { debounce: boolean }) => void;

const choiceClass = (active: boolean) =>
  `flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 ${
    active ? "border-primary bg-blue-50 ring-2 ring-primary/30" : "border-slate-200 hover:bg-slate-50"
  }`;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function QuestionInput({
  question,
  answer,
  onAnswer,
}: {
  question: ViewQuestion;
  answer: AnswerValue | undefined;
  onAnswer: OnAnswer;
}) {
  if (question.type === "SINGLE_CHOICE") {
    const selected = typeof answer?.selected === "string" ? answer.selected : "";
    return (
      <fieldset className="space-y-2">
        <legend className="sr-only">Chọn một đáp án</legend>
        {question.options.map((o) => (
          <label key={o.id} className={choiceClass(selected === o.id)}>
            <input
              type="radio"
              name={`q-${question.id}`}
              value={o.id}
              checked={selected === o.id}
              onChange={() => onAnswer(o.id, { debounce: false })}
              className="mt-1 size-5"
            />
            <span className="font-semibold">{o.label}.</span>
            <MathHtml html={o.contentHtml} />
          </label>
        ))}
        {selected && (
          <button type="button" onClick={() => onAnswer(null, { debounce: false })} className="text-sm text-slate-500 underline">
            Bỏ chọn
          </button>
        )}
      </fieldset>
    );
  }

  if (question.type === "TRUE_FALSE") {
    const map = isPlainObject(answer?.selected) ? answer.selected : {};
    const set = (optionId: string, value: boolean) => onAnswer({ ...map, [optionId]: value }, { debounce: false });
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-600">Với mỗi ý, chọn Đúng hoặc Sai.</p>
        {question.options.map((o) => (
          <div key={o.id} className="rounded-lg border border-slate-200 p-3">
            <div className="mb-2 flex gap-2">
              <span className="font-semibold">{o.label})</span>
              <MathHtml html={o.contentHtml} />
            </div>
            <div className="flex gap-3">
              {[
                { value: true, text: "Đúng" },
                { value: false, text: "Sai" },
              ].map((c) => (
                <label key={String(c.value)} className={`${choiceClass(map[o.id] === c.value)} items-center`}>
                  <input
                    type="radio"
                    name={`q-${question.id}-${o.id}`}
                    checked={map[o.id] === c.value}
                    onChange={() => set(o.id, c.value)}
                    className="size-5"
                  />
                  {c.text}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return <ShortAnswerInput key={question.id} question={question} initial={answer?.textAnswer ?? ""} onAnswer={onAnswer} />;
}

function ShortAnswerInput({
  question,
  initial,
  onAnswer,
}: {
  question: ViewQuestion;
  initial: string;
  onAnswer: OnAnswer;
}) {
  // Giữ chữ đang gõ trong ô ngay lập tức; việc lưu lên máy chủ được trì hoãn ngắn ở bộ điều khiển.
  const [text, setText] = useState(initial);
  return (
    <div>
      <label htmlFor={`short-${question.id}`} className="mb-1 block text-sm font-medium">
        Nhập đáp án (một số)
      </label>
      <input
        id={`short-${question.id}`}
        value={text}
        inputMode="decimal"
        autoComplete="off"
        maxLength={20}
        placeholder="Ví dụ: 12 hoặc -3,5"
        onChange={(e) => {
          setText(e.target.value);
          onAnswer(e.target.value, { debounce: true });
        }}
        className={`${inputClass} sm:max-w-xs`}
      />
    </div>
  );
}
