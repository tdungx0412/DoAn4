import { MathText } from "@/components/math-text";
import { formatPoints } from "@/lib/format";
import { badge, badgeTone } from "@/components/ui";

type ViewOption = { label: string; content: string; isCorrect?: boolean };

export type QuestionViewData = {
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  content: string;
  imageUrl: string | null;
  options: ViewOption[];
  explanation?: string | null;
  correctText?: string | null;
};

/**
 * Hiển thị một câu hỏi. Đáp án đúng chỉ hiện khi `showAnswers` bật VÀ dữ liệu truyền vào có `isCorrect`.
 * Khi làm bài thật (Giai đoạn 4) máy chủ không gửi `isCorrect`/`correctText` xuống nên không thể lộ đáp án.
 */
export function QuestionView({
  index,
  points,
  question,
  showAnswers = false,
}: {
  index: number;
  points?: number;
  question: QuestionViewData;
  showAnswers?: boolean;
}) {
  return (
    <article className="space-y-3">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Câu {index}</h3>
        {points !== undefined && (
          <span className={`${badge} ${badgeTone.slate}`}>{formatPoints(points)} điểm</span>
        )}
      </header>

      <div>
        <MathText text={question.content} />
      </div>

      {question.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={question.imageUrl} alt={`Hình minh họa câu ${index}`} className="max-h-72 rounded-lg border border-slate-200" />
      )}

      {question.type === "SINGLE_CHOICE" && (
        <ul className="space-y-2">
          {question.options.map((o) => {
            const correct = showAnswers && o.isCorrect;
            return (
              <li
                key={o.label}
                className={`flex gap-2 rounded-lg border px-3 py-2 ${
                  correct ? "border-green-500 bg-green-50" : "border-slate-200"
                }`}
              >
                <span className="font-semibold">{o.label}.</span>
                <MathText text={o.content} />
                {correct && <span className="ml-auto text-sm font-medium text-green-700">Đáp án đúng</span>}
              </li>
            );
          })}
        </ul>
      )}

      {question.type === "TRUE_FALSE" && (
        <ul className="space-y-2">
          {question.options.map((o) => (
            <li key={o.label} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <span className="font-semibold">{o.label})</span>
              <MathText text={o.content} />
              {showAnswers && o.isCorrect !== undefined && (
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                    o.isCorrect ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                  }`}
                >
                  {o.isCorrect ? "Đúng" : "Sai"}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {question.type === "SHORT_ANSWER" &&
        (showAnswers && question.correctText ? (
          <p className="rounded-lg border border-green-500 bg-green-50 px-3 py-2">
            Đáp án: <span className="font-semibold">{question.correctText.replace(".", ",")}</span>
          </p>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">
            Học sinh nhập đáp án là một số.
          </p>
        ))}

      {showAnswers && question.explanation && (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm">
          <span className="font-medium">Giải thích: </span>
          <MathText text={question.explanation} />
        </div>
      )}
    </article>
  );
}
