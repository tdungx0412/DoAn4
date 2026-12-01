// Quy tắc thuần của chế độ "Luyện từng câu" (không truy cập CSDL, để test được).
import { canRevealAnswers, type ShowAnswersMode } from "@/lib/answer-visibility";
import { gradeQuestion } from "@/lib/grading";

/** Kết quả kiểm tra quyền luyện từng câu của một học sinh với một bài giao. */
export type LearnAccess = "ok" | "not_practice" | "closed" | "answers_hidden" | "need_attempt";

/**
 * Chỉ đề luyện tập công khai (không gắn lớp) đang mở, và chỉ sau khi học sinh đã NỘP ít nhất một lần "Làm bài":
 * bảng xếp hạng đề luyện tập tính lần làm đầu, nếu cho luyện từng câu (thấy đáp án) trước thì lần đầu luôn được 10 điểm.
 */
export function learnAccess(
  a: { isPublic: boolean; isActive: boolean; classId: string | null; showAnswers: ShowAnswersMode },
  submittedCount: number,
): LearnAccess {
  if (!a.isPublic || a.classId !== null) return "not_practice";
  if (!a.isActive) return "closed";
  // Luyện từng câu hiện đáp án ngay, nên vẫn phải qua CỔNG DUY NHẤT answer-visibility.ts: đề nào không cho xem đáp án
  // sau khi nộp (AFTER_CLOSE khi chưa đóng, NEVER) thì không có chế độ này.
  if (!canRevealAnswers(a.showAnswers, "OPEN", 0, a.isPublic)) return "answers_hidden";
  if (submittedCount < 1) return "need_attempt";
  return "ok";
}

export type LearnSummary = { total: number; answered: number; correct: number; correctRate: number | null; done: boolean };

/** Tiến độ luyện của một đề. Chỉ đếm câu còn nằm trong đề (câu đã bị gỡ khỏi đề thì bỏ qua). */
export function summarizeLearn(questionIds: readonly string[], answers: readonly { questionId: string; isCorrect: boolean }[]): LearnSummary {
  const inExam = new Set(questionIds);
  const mine = answers.filter((a) => inExam.has(a.questionId));
  const answered = mine.length;
  const correct = mine.filter((a) => a.isCorrect).length;
  const total = questionIds.length;
  return { total, answered, correct, correctRate: answered === 0 ? null : correct / answered, done: total > 0 && answered >= total };
}

/** Vị trí câu chưa làm đầu tiên (theo thứ tự trong đề); làm hết rồi thì về câu đầu. */
export function firstUnanswered(questionIds: readonly string[], answeredIds: ReadonlySet<string>): number {
  const i = questionIds.findIndex((id) => !answeredIds.has(id));
  return i === -1 ? 0 : i;
}

export type FeedbackQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  correctText: string | null;
  options: { id: string; isCorrect: boolean }[];
};
export type LearnFeedback = { isCorrect: boolean; correctOptionIds: string[]; correctText: string | null };

/**
 * Chấm một câu khi luyện (dùng lại gradeQuestion của phần làm bài): đúng hoàn toàn hay không, kèm đáp án đúng.
 * Chọn 1: id phương án đúng. Đúng/Sai: id các ý mang giá trị Đúng. Trả lời ngắn: đáp án dạng chữ.
 */
export function learnFeedback(q: FeedbackQuestion, answer: { selected: unknown; textAnswer: string | null }): LearnFeedback {
  const graded = gradeQuestion({ id: q.id, type: q.type, points: 1, correctText: q.correctText, options: q.options }, answer);
  return {
    isCorrect: graded.isCorrect,
    correctOptionIds: q.type === "SHORT_ANSWER" ? [] : q.options.filter((o) => o.isCorrect).map((o) => o.id),
    correctText: q.type === "SHORT_ANSWER" ? q.correctText : null,
  };
}
