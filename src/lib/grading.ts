import { isShortAnswerCorrect } from "@/lib/short-answer";

export type GradingOption = { id: string; isCorrect: boolean };

export type GradingQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  /** Điểm tối đa của câu trong đề. */
  points: number;
  correctText: string | null;
  options: GradingOption[];
};

/**
 * Đáp án học sinh đã lưu.
 * - SINGLE_CHOICE: selected = id đáp án (chuỗi)
 * - TRUE_FALSE: selected = { [id ý]: true/false }
 * - SHORT_ANSWER: textAnswer
 */
export type GradingAnswer = { selected: unknown; textAnswer: string | null };

export type GradedQuestion = {
  questionId: string;
  maxPoints: number;
  score: number;
  /** Đúng hoàn toàn (Đúng/Sai: đúng cả 4 ý). */
  isCorrect: boolean;
  answered: boolean;
};

export type GradedAttempt = {
  items: GradedQuestion[];
  rawScore: number;
  maxScore: number;
  /** Điểm quy về thang 10, làm tròn 2 chữ số. */
  score10: number;
  correctCount: number;
  answeredCount: number;
};

/** Câu Đúng/Sai 4 ý: đúng 1 ý được 10%, 2 ý 25%, 3 ý 50%, 4 ý 100% điểm của câu (đề THPT 2025). */
export const TRUE_FALSE_FRACTIONS: Readonly<Record<number, number>> = { 0: 0, 1: 0.1, 2: 0.25, 3: 0.5, 4: 1 };

const round2 = (n: number) => Math.round(n * 100) / 100;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function gradeQuestion(q: GradingQuestion, answer: GradingAnswer | undefined): GradedQuestion {
  const base = { questionId: q.id, maxPoints: q.points };
  const selected = answer?.selected;

  if (q.type === "SINGLE_CHOICE") {
    const chosen = typeof selected === "string" && selected !== "" ? selected : null;
    const correct = chosen !== null && q.options.some((o) => o.id === chosen && o.isCorrect);
    return { ...base, answered: chosen !== null, isCorrect: correct, score: correct ? round2(q.points) : 0 };
  }

  if (q.type === "TRUE_FALSE") {
    const map = isPlainObject(selected) ? selected : {};
    // Chỉ xét các ý thật sự thuộc câu; khóa lạ trong dữ liệu bị bỏ qua. Ý chưa chọn tính là sai.
    const answered = q.options.some((o) => typeof map[o.id] === "boolean");
    const right = q.options.filter((o) => typeof map[o.id] === "boolean" && map[o.id] === o.isCorrect).length;
    const n = q.options.length;
    const fraction = n === 4 ? TRUE_FALSE_FRACTIONS[right] : n > 0 ? right / n : 0;
    return { ...base, answered, isCorrect: n > 0 && right === n, score: round2(q.points * fraction) };
  }

  // SHORT_ANSWER
  const given = answer?.textAnswer ?? "";
  const answered = given.trim() !== "";
  const correct = answered && q.correctText !== null && isShortAnswerCorrect(given, q.correctText);
  return { ...base, answered, isCorrect: correct, score: correct ? round2(q.points) : 0 };
}

/** Chấm cả bài. Câu không có đáp án được tính 0 điểm. */
export function gradeAttempt(
  questions: readonly GradingQuestion[],
  answers: Readonly<Record<string, GradingAnswer>>,
): GradedAttempt {
  const items = questions.map((q) => gradeQuestion(q, answers[q.id]));
  const rawScore = round2(items.reduce((s, i) => s + i.score, 0));
  const maxScore = round2(items.reduce((s, i) => s + i.maxPoints, 0));
  return {
    items,
    rawScore,
    maxScore,
    score10: maxScore > 0 ? round2((rawScore / maxScore) * 10) : 0,
    correctCount: items.filter((i) => i.isCorrect).length,
    answeredCount: items.filter((i) => i.answered).length,
  };
}
