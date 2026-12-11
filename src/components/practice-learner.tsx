"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { answerPracticeQuestionAction, resetLearnProgressAction } from "@/app/actions/learn";
import { MathHtml } from "@/components/math-html";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import type { LearnQuestion, LearnResult, LearnSession } from "@/lib/learn";
import type { LearnSummary } from "@/lib/learn-rules";

type Session = Extract<LearnSession, { kind: "ok" }>;

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

/** Luyện từng câu: chọn là biết ngay đúng/sai. Đáp án đúng chỉ có sau khi máy chủ chấm câu đó. */
export function PracticeLearner({ session }: { session: Session }) {
  const router = useRouter();
  const pathname = usePathname();
  const { questions } = session;
  const [index, setIndex] = useState(session.startIndex);
  const [results, setResults] = useState<Record<string, LearnResult>>(() =>
    Object.fromEntries(questions.filter((q) => q.result).map((q) => [q.id, q.result as LearnResult])),
  );
  const [summary, setSummary] = useState<LearnSummary>(session.summary);
  const [error, setError] = useState<string | null>(null);
  /** Phiên đăng nhập đã hết: hiện thêm link đăng nhập lại (quay về đúng trang này). */
  const [needLogin, setNeedLogin] = useState(false);
  /** Tăng mỗi lần "Luyện lại từ đầu" để ô trả lời được dựng mới (kể cả khi đang đứng ở câu 1, key theo câu không đổi). */
  const [round, setRound] = useState(0);
  const [pending, startTransition] = useTransition();

  const q = questions[index];
  const result = results[q.id] ?? null;
  const isLast = index === questions.length - 1;

  function submit(raw: unknown) {
    if (pending || result) return;
    setError(null);
    setNeedLogin(false);
    startTransition(async () => {
      try {
        const r = await answerPracticeQuestionAction(session.assignmentId, q.id, raw);
        if (!r.ok) {
          setError(r.message);
          setNeedLogin(Boolean(r.needLogin));
          return;
        }
        setResults((m) => ({ ...m, [r.questionId]: r.result }));
        setSummary(r.summary);
      } catch {
        setError("Không gửi được câu trả lời. Kiểm tra kết nối mạng rồi thử lại.");
      }
    });
  }

  function reset() {
    if (!window.confirm("Xóa toàn bộ tiến độ luyện của đề này và làm lại từ câu 1?")) return;
    setError(null);
    setNeedLogin(false);
    startTransition(async () => {
      try {
        const r = await resetLearnProgressAction(session.assignmentId);
        if (!r.ok) {
          setError(r.needLogin ? "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục luyện." : "Chưa xóa được tiến độ, hãy thử lại.");
          setNeedLogin(Boolean(r.needLogin));
          return;
        }
        setResults({});
        setSummary({ ...summary, answered: 0, correct: 0, correctRate: null, done: false });
        setIndex(0);
        setRound((n) => n + 1);
        router.refresh();
      } catch {
        // Mất mạng: báo ngay tại chỗ, giữ nguyên tiến độ trên màn hình (không ném lỗi ra cả trang).
        setError("Không xóa được tiến độ. Kiểm tra kết nối mạng rồi thử lại.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-2`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">
            Câu {index + 1}/{questions.length}
          </span>
          <span className="text-slate-600">
            Đã làm {summary.answered}/{summary.total} · Đúng {summary.correct}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Tiến độ luyện" aria-valuemin={0} aria-valuemax={summary.total} aria-valuenow={summary.answered}>
          <div className="h-full bg-primary transition-all" style={{ width: `${pct(summary.answered, summary.total)}%` }} />
        </div>
      </div>

      <section aria-label={`Câu ${index + 1}`} className={`${card} space-y-4`}>
        <div>
          <MathHtml html={q.contentHtml} />
        </div>
        {q.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={q.imageUrl} alt={`Hình minh họa câu ${index + 1}`} className="max-h-80 rounded-lg border border-slate-200" />
        )}

        <AnswerArea key={`${q.id}:${round}`} question={q} result={result} pending={pending} onSubmit={submit} />

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
            {needLogin && (
              <>
                {" "}
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold underline">
                  Đăng nhập lại
                </Link>
              </>
            )}
          </p>
        )}

        {result && (
          <div className={`rounded-lg px-4 py-3 ${result.isCorrect ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`} aria-live="polite">
            <p className="font-semibold">{result.isCorrect ? "✔ Chính xác!" : "✘ Chưa đúng."}</p>
            {result.correctText !== null && <p className="mt-1 text-sm">Đáp án đúng: {result.correctText}</p>}
            {result.explanationHtml && (
              <div className="mt-2 text-sm text-slate-800">
                <span className="font-medium">Lời giải: </span>
                <MathHtml html={result.explanationHtml} />
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-4">
          <button type="button" className={btnSecondary} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            ← Câu trước
          </button>
          <button type="button" className={result ? btnPrimary : btnSecondary} disabled={isLast} onClick={() => setIndex((i) => i + 1)}>
            Câu tiếp →
          </button>
        </div>
      </section>

      {summary.done && (
        <section aria-label="Tổng kết" className={`${card} space-y-2 text-center`}>
          <h2 className="text-lg font-semibold">Hoàn thành đề luyện!</h2>
          <p>
            Bạn đúng <strong>{summary.correct}</strong>/{summary.total} câu ({pct(summary.correct, summary.total)}%).
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/student/practice" className="text-sm text-primary hover:underline">
          ← Về kho đề luyện tập
        </Link>
        <button type="button" className={btnSecondary} disabled={pending || summary.answered === 0} onClick={reset}>
          Luyện lại từ đầu
        </button>
      </div>
    </div>
  );
}

/** Ô trả lời theo dạng câu. Đã có kết quả thì khóa lại và tô màu đúng/sai. */
function AnswerArea({
  question,
  result,
  pending,
  onSubmit,
}: {
  question: LearnQuestion;
  result: LearnResult | null;
  pending: boolean;
  onSubmit: (raw: unknown) => void;
}) {
  const locked = result !== null || pending;
  const [draftTf, setTf] = useState<Record<string, boolean>>({});
  const [draftText, setText] = useState("");
  // Đã có kết quả thì luôn hiện câu trả lời ĐÃ CHỐT trên máy chủ (có thể do tab khác gửi trước), không phải lựa chọn tạm của tab này.
  const tf = result ? ((result.yourAnswer.selected as Record<string, boolean> | null) ?? {}) : draftTf;
  const text = result ? (result.yourAnswer.textAnswer ?? "") : draftText;

  if (question.type === "SINGLE_CHOICE") {
    const chosen = typeof result?.yourAnswer.selected === "string" ? result.yourAnswer.selected : null;
    return (
      <ul className="space-y-2">
        {question.options.map((o) => {
          const isRight = result?.correctOptionIds.includes(o.id) ?? false;
          const isMineWrong = result !== null && chosen === o.id && !isRight;
          const tone = isRight ? "border-green-500 bg-green-50" : isMineWrong ? "border-red-500 bg-red-50" : "border-slate-200 hover:border-primary";
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={chosen === o.id}
                onClick={() => onSubmit(o.id)}
                className={`flex min-h-11 w-full items-start gap-3 rounded-lg border px-3 py-2 text-left disabled:cursor-default ${tone}`}
              >
                <span className="font-semibold">{o.label}.</span>
                <MathHtml html={o.contentHtml} />
                {isRight && <span className="ml-auto text-sm font-medium text-green-800">Đáp án đúng</span>}
                {isMineWrong && <span className="ml-auto text-sm font-medium text-red-800">Bạn chọn</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  if (question.type === "TRUE_FALSE") {
    const complete = question.options.every((o) => typeof tf[o.id] === "boolean");
    return (
      <div className="space-y-2">
        {question.options.map((o) => {
          const right = result ? result.correctOptionIds.includes(o.id) : null;
          const ok = result !== null && tf[o.id] === right;
          return (
            <div key={o.id} className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 ${result ? (ok ? "border-green-500 bg-green-50" : "border-red-500 bg-red-50") : "border-slate-200"}`}>
              <span className="font-semibold">{o.label})</span>
              <MathHtml html={o.contentHtml} className="flex-1" />
              {[true, false].map((v) => (
                <label key={String(v)} className="flex min-h-11 items-center gap-1 text-sm">
                  <input type="radio" name={`tf-${o.id}`} disabled={locked} checked={tf[o.id] === v} onChange={() => setTf((m) => ({ ...m, [o.id]: v }))} />
                  {v ? "Đúng" : "Sai"}
                </label>
              ))}
              {result && <span className="text-sm font-medium">{right ? "→ Đúng" : "→ Sai"}</span>}
            </div>
          );
        })}
        {!result && (
          <button type="button" className={btnPrimary} disabled={locked || !complete} onClick={() => onSubmit(tf)}>
            Kiểm tra
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        inputMode="decimal"
        maxLength={20}
        disabled={locked}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Câu trả lời"
        className="min-h-11 rounded-lg border border-slate-300 px-3"
      />
      {!result && (
        <button type="button" className={btnPrimary} disabled={locked || text.trim() === ""} onClick={() => onSubmit(text)}>
          Kiểm tra
        </button>
      )}
    </div>
  );
}
