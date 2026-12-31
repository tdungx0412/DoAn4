import { MathText } from "@/components/math-text";
import { formatPoints } from "@/lib/format";
import type { ReviewItem, ReviewOutcome } from "@/lib/review";
import { badge, badgeTone } from "@/components/ui";

const OUTCOME: Record<ReviewOutcome, { label: string; className: string }> = {
  CORRECT: { label: "Đúng", className: "bg-green-100 text-green-800" },
  PARTIAL: { label: "Đúng một phần", className: "bg-amber-100 text-amber-800" },
  WRONG: { label: "Sai", className: "bg-red-100 text-red-800" },
  UNANSWERED: { label: "Chưa làm", className: "bg-slate-100 text-slate-700" },
};

/** Một câu trong trang xem lại. Chỉ dùng cho dữ liệu đã qua cổng `answersVisibility`. */
export function ReviewItemView({ index, item, audience = "student" }: { index: number; item: ReviewItem; audience?: "student" | "teacher" }) {
  const outcome = OUTCOME[item.outcome];
  // Trang giáo viên xem bài của học sinh: đổi cách xưng hô "Bạn" thành "Học sinh".
  const who = audience === "teacher" ? "Học sinh" : "Bạn";

  return (
    <article className="space-y-3">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Câu {index}</h3>
        <span className={`${badge} ${outcome.className}`}>{outcome.label}</span>
        <span className={`${badge} ${badgeTone.slate}`}>
          {formatPoints(item.earned)}/{formatPoints(item.maxPoints)} điểm
        </span>
      </header>

      <div>
        <MathText text={item.content} />
      </div>
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={item.imageUrl} alt={`Hình minh họa câu ${index}`} className="max-h-72 rounded-lg border border-slate-200" />
      )}

      {item.type === "SINGLE_CHOICE" && (
        <ul className="space-y-2">
          {item.choices.map((c) => {
            const style = c.isCorrect
              ? "border-green-500 bg-green-50"
              : c.chosen
                ? "border-red-400 bg-red-50"
                : "border-slate-200";
            return (
              <li key={c.label} className={`flex flex-wrap items-start gap-2 rounded-lg border px-3 py-2 ${style}`}>
                <span className="font-semibold">{c.label}.</span>
                <MathText text={c.content} />
                <span className="ml-auto flex gap-2 text-xs font-medium">
                  {c.chosen && <span className={c.isCorrect ? "text-green-700" : "text-red-700"}>{who} chọn</span>}
                  {c.isCorrect && <span className="text-green-700">Đáp án đúng</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {item.type === "TRUE_FALSE" && (
        <ul className="space-y-2">
          {item.statements.map((s) => {
            const right = s.chosen === s.correct;
            return (
              <li key={s.label} className="rounded-lg border border-slate-200 px-3 py-2">
                <div className="flex gap-2">
                  <span className="font-semibold">{s.label})</span>
                  <MathText text={s.content} />
                </div>
                <p className="mt-1 text-sm">
                  {who} chọn:{" "}
                  <span className={right ? "font-medium text-green-700" : "font-medium text-red-700"}>
                    {s.chosen === null ? "Chưa chọn" : s.chosen ? "Đúng" : "Sai"}
                  </span>
                  {" · "}Đáp án: <span className="font-medium">{s.correct ? "Đúng" : "Sai"}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {item.type === "SHORT_ANSWER" && (
        <div className="space-y-1 text-sm">
          <p>
            {who} trả lời:{" "}
            <span className={item.outcome === "CORRECT" ? "font-medium text-green-700" : "font-medium text-red-700"}>
              {item.studentText?.trim() ? item.studentText : "Chưa trả lời"}
            </span>
          </p>
          <p>
            Đáp án đúng: <span className="font-medium text-green-700">{item.correctText?.replace(".", ",") ?? "—"}</span>
          </p>
        </div>
      )}

      {item.explanation && (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm">
          <span className="font-medium">Giải thích: </span>
          <MathText text={item.explanation} />
        </div>
      )}
    </article>
  );
}
