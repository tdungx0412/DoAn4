import { isAnswered } from "@/lib/answer-validate";
import { displayOptions, orderQuestionIds } from "@/lib/attempt-view";

// Dữ liệu xem lại bài đã nộp. Hàm này LUÔN chứa đáp án đúng, nên chỉ được gọi sau khi
// `answersVisibility` cho phép (xem src/lib/results.ts). Không bao giờ gọi trong lúc đang làm bài.

export type ReviewOutcome = "CORRECT" | "PARTIAL" | "WRONG" | "UNANSWERED";

export type ReviewChoice = { label: string; content: string; chosen: boolean; isCorrect: boolean };
export type ReviewStatement = { label: string; content: string; chosen: boolean | null; correct: boolean };

export type ReviewItem = {
  questionId: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  content: string;
  imageUrl: string | null;
  maxPoints: number;
  earned: number;
  outcome: ReviewOutcome;
  choices: ReviewChoice[];
  statements: ReviewStatement[];
  studentText: string | null;
  correctText: string | null;
  explanation: string | null;
};

export type ReviewRow = {
  points: number;
  question: {
    id: string;
    type: ReviewItem["type"];
    content: string;
    imageUrl: string | null;
    explanation: string | null;
    correctText: string | null;
    options: { id: string; label: string; content: string; isCorrect: boolean }[];
  };
};

export type ReviewAnswer = {
  selected: unknown;
  textAnswer: string | null;
  score: number | null;
  isCorrect: boolean | null;
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function buildReview(
  rows: readonly ReviewRow[],
  answers: Readonly<Record<string, ReviewAnswer>>,
  order: readonly string[] | null,
  shuffleOptions: boolean,
  attemptId: string,
): ReviewItem[] {
  const byId = new Map(rows.map((r) => [r.question.id, r]));

  return orderQuestionIds(rows.map((r) => r.question.id), order).map((id) => {
    const { points, question: q } = byId.get(id)!;
    const a = answers[id];
    const earned = a?.score ?? 0;

    let outcome: ReviewOutcome;
    if (a?.isCorrect) outcome = "CORRECT";
    else if (earned > 0) outcome = "PARTIAL";
    else outcome = isAnswered(q.type, a?.selected, a?.textAnswer ?? null) ? "WRONG" : "UNANSWERED";

    const item: ReviewItem = {
      questionId: q.id,
      type: q.type,
      content: q.content,
      imageUrl: q.imageUrl,
      maxPoints: points,
      earned,
      outcome,
      choices: [],
      statements: [],
      studentText: null,
      correctText: null,
      explanation: q.explanation,
    };

    if (q.type === "SINGLE_CHOICE") {
      const chosenId = typeof a?.selected === "string" ? a.selected : null;
      // Cùng thứ tự và cùng nhãn A-D với lúc làm bài.
      item.choices = displayOptions(q.options, q.type, shuffleOptions, attemptId, q.id).map((o) => ({
        label: o.label,
        content: o.content,
        chosen: o.id === chosenId,
        isCorrect: o.isCorrect,
      }));
    } else if (q.type === "TRUE_FALSE") {
      const map = isPlainObject(a?.selected) ? a.selected : {};
      item.statements = q.options.map((o) => ({
        label: o.label,
        content: o.content,
        chosen: typeof map[o.id] === "boolean" ? (map[o.id] as boolean) : null,
        correct: o.isCorrect,
      }));
    } else {
      item.studentText = a?.textAnswer ?? null;
      item.correctText = q.correctText;
    }
    return item;
  });
}
