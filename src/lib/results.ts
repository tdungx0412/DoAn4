import "server-only";
import { db } from "@/lib/db";
import { answersVisibility, attemptsLeftForReview, type AnswersVisibility } from "@/lib/answer-visibility";
import { assignmentStatus } from "@/lib/assignment-status";
import { finalizeAttempt } from "@/lib/attempts";
import { isExpired } from "@/lib/attempt-rules";
import { buildReview, type ReviewAnswer, type ReviewItem } from "@/lib/review";

// Học sinh chỉ chạm được vào lượt làm của chính mình: mọi truy vấn đều gắn studentId.

const attemptSelect = {
  id: true,
  status: true,
  deadlineAt: true,
  score: true,
  attemptNo: true,
  submittedAt: true,
  questionOrder: true,
  assignmentId: true,
  assignment: {
    select: {
      examId: true,
      maxAttempts: true,
      isActive: true,
      openAt: true,
      closeAt: true,
      showAnswers: true,
      shuffleOptions: true,
      isPublic: true,
      exam: { select: { title: true } },
    },
  },
} as const;

export type ReviewAccess = { visibility: AnswersVisibility; closeAt: Date | null };

type AttemptForVisibility = {
  assignmentId: string;
  assignment: { isActive: boolean; openAt: Date | null; closeAt: Date | null; showAnswers: AnswersVisibilityMode; maxAttempts: number; isPublic: boolean };
};
type AnswersVisibilityMode = Parameters<typeof answersVisibility>[0];

/** Quyền xem đáp án của một lượt: cần biết trạng thái bài và số lượt học sinh còn được làm. */
async function visibilityFor(studentId: string, attempt: AttemptForVisibility, now: Date): Promise<AnswersVisibility> {
  // Chỉ lượt đã nộp là "đã dùng xong" (xem attemptsLeftForReview): lượt đang làm dở chưa tính.
  const [mine, grant] = await Promise.all([
    db.attempt.findMany({ where: { assignmentId: attempt.assignmentId, studentId }, select: { status: true } }),
    db.attemptGrant.findUnique({ where: { assignmentId_studentId: { assignmentId: attempt.assignmentId, studentId } }, select: { extraAttempts: true } }),
  ]);
  const status = assignmentStatus(attempt.assignment, now);
  // Số lượt tối đa của riêng học sinh này (giáo viên có thể đã cấp thêm). Giờ đóng riêng KHÔNG đổi trạng thái "đã đóng" của bài.
  const maxAttempts = attempt.assignment.maxAttempts + (grant?.extraAttempts ?? 0);
  return answersVisibility(attempt.assignment.showAnswers, status, attemptsLeftForReview(maxAttempts, mine), attempt.assignment.isPublic);
}

/** Học sinh được xem đáp án của lượt đã nộp này chưa (chưa nộp hoặc không phải của mình thì trả null). */
export async function getReviewAccess(studentId: string, attemptId: string, now: Date = new Date()): Promise<ReviewAccess | null> {
  const attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: attemptSelect });
  if (!attempt || attempt.status !== "SUBMITTED") return null;
  return { visibility: await visibilityFor(studentId, attempt, now), closeAt: attempt.assignment.closeAt };
}

export type ReviewResult =
  | { kind: "not-found" }
  | { kind: "in-progress" }
  | { kind: "hidden"; visibility: Exclude<AnswersVisibility, { kind: "available" }>; closeAt: Date | null; title: string }
  | { kind: "ready"; title: string; attemptNo: number; score: number; submittedAt: Date | null; items: ReviewItem[] };

/**
 * Dữ liệu xem lại một lượt đã nộp. Đáp án đúng, giải thích chỉ được ĐỌC ra khỏi CSDL sau khi
 * `answersVisibility` cho phép; nếu chưa được phép thì hàm trả về sớm và không truy vấn chúng.
 */
export async function getAttemptReview(studentId: string, attemptId: string, now: Date = new Date()): Promise<ReviewResult> {
  let attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: attemptSelect });
  if (!attempt || attempt.status === "VOIDED") return { kind: "not-found" };

  if (attempt.status === "IN_PROGRESS") {
    if (!isExpired(attempt.deadlineAt, now)) return { kind: "in-progress" };
    await finalizeAttempt(attemptId, now); // quá hạn mà chưa ai chốt thì chốt luôn
    attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: attemptSelect });
    if (!attempt || attempt.status !== "SUBMITTED") return { kind: "not-found" };
  }

  const title = attempt.assignment.exam.title;
  const visibility = await visibilityFor(studentId, attempt, now);
  if (visibility.kind !== "available") {
    return { kind: "hidden", visibility, closeAt: attempt.assignment.closeAt, title };
  }

  const [rows, answers] = await Promise.all([
    db.examQuestion.findMany({
      where: { examId: attempt.assignment.examId },
      orderBy: { position: "asc" },
      select: {
        points: true,
        question: {
          select: {
            id: true,
            type: true,
            content: true,
            imageUrl: true,
            explanation: true,
            correctText: true,
            options: { orderBy: { label: "asc" }, select: { id: true, label: true, content: true, isCorrect: true } },
          },
        },
      },
    }),
    db.answer.findMany({ where: { attemptId }, select: { questionId: true, selected: true, textAnswer: true, score: true, isCorrect: true } }),
  ]);

  const answerMap: Record<string, ReviewAnswer> = {};
  for (const a of answers) {
    answerMap[a.questionId] = { selected: a.selected, textAnswer: a.textAnswer, score: a.score, isCorrect: a.isCorrect };
  }
  const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder.filter((x): x is string => typeof x === "string") : null;

  return {
    kind: "ready",
    title,
    attemptNo: attempt.attemptNo,
    score: attempt.score ?? 0,
    submittedAt: attempt.submittedAt,
    items: buildReview(rows, answerMap, order, attempt.assignment.shuffleOptions, attempt.id),
  };
}

/** Số lượt gần nhất hiện ở trang lịch sử (học sinh luyện nhiều thì danh sách không phình mãi). */
export const HISTORY_LIMIT = 200;

/** Các lượt đã nộp gần nhất của học sinh (tối đa HISTORY_LIMIT), mới nhất trước. */
export async function listStudentHistory(studentId: string) {
  return db.attempt.findMany({
    where: { studentId, status: "SUBMITTED" },
    orderBy: { submittedAt: "desc" },
    take: HISTORY_LIMIT,
    select: {
      id: true,
      attemptNo: true,
      score: true,
      submittedAt: true,
      assignment: { select: { exam: { select: { title: true } }, class: { select: { name: true } } } },
    },
  });
}
