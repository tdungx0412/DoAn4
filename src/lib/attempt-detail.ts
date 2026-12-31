import "server-only";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";
import { isExpired } from "@/lib/attempt-rules";
import { gradeQuestion } from "@/lib/grading";
import { buildReview, type ReviewAnswer } from "@/lib/review";

/**
 * Bài làm của MỘT học sinh cho giáo viên xem (đáp án học sinh chọn, đáp án đúng, đúng/sai, điểm từng câu).
 * Chỉ trả về nếu đề của bài giao thuộc giáo viên này và lượt làm thuộc đúng bài giao đó (người khác nhận null).
 * Giáo viên xem được cả lúc học sinh còn đang làm: khi đó điểm từng câu được chấm tạm tại chỗ, không ghi vào CSDL.
 * Dữ liệu này có đáp án đúng nên TUYỆT ĐỐI chỉ dùng ở trang của giáo viên, không bao giờ gửi cho học sinh.
 */
export async function getTeacherAttemptDetail(ownerId: string, assignmentId: string, attemptId: string, now: Date = new Date()) {
  const select = {
    id: true,
    status: true,
    attemptNo: true,
    startedAt: true,
    submittedAt: true,
    deadlineAt: true,
    score: true,
    tabLeaveCount: true,
    voidedAt: true,
    voidReason: true,
    questionOrder: true,
    studentId: true,
    student: { select: { id: true, name: true, email: true, avatarUrl: true } },
    assignment: {
      select: {
        id: true,
        examId: true,
        shuffleOptions: true,
        durationMin: true,
        exam: { select: { title: true } },
        class: { select: { name: true } },
      },
    },
  } as const;
  const where = { id: attemptId, assignmentId, assignment: { exam: { ownerId } } };

  let attempt = await db.attempt.findFirst({ where, select });
  if (!attempt) return null;

  if (attempt.status === "IN_PROGRESS" && isExpired(attempt.deadlineAt, now)) {
    await finalizeAttempt(attempt.id, now); // quá hạn mà chưa ai chốt thì chốt luôn (giống các trang khác)
    attempt = await db.attempt.findFirst({ where, select });
    if (!attempt) return null;
  }

  const [rows, answers, siblings] = await Promise.all([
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
    db.answer.findMany({ where: { attemptId: attempt.id }, select: { questionId: true, selected: true, textAnswer: true, score: true, isCorrect: true } }),
    db.attempt.findMany({
      where: { assignmentId, studentId: attempt.studentId },
      orderBy: { attemptNo: "asc" },
      select: { id: true, attemptNo: true, status: true },
    }),
  ]);

  // Lượt chưa chốt hoặc đã bị hủy thì Answer không có điểm hợp lệ: chấm tạm tại chỗ (đúng hàm chấm điểm thật, không ghi CSDL).
  const live = attempt.status !== "SUBMITTED";
  const rowById = new Map(rows.map((r) => [r.question.id, r]));
  const answerMap: Record<string, ReviewAnswer> = {};
  for (const a of answers) {
    const row = rowById.get(a.questionId);
    if (live && row) {
      // Lượt chưa chốt thì Answer chưa có điểm: chấm tạm bằng đúng hàm chấm điểm thật.
      const g = gradeQuestion(
        {
          id: row.question.id,
          type: row.question.type,
          points: row.points,
          correctText: row.question.correctText,
          options: row.question.options.map((o) => ({ id: o.id, isCorrect: o.isCorrect })),
        },
        { selected: a.selected, textAnswer: a.textAnswer },
      );
      answerMap[a.questionId] = { selected: a.selected, textAnswer: a.textAnswer, score: g.score, isCorrect: g.isCorrect };
    } else {
      answerMap[a.questionId] = { selected: a.selected, textAnswer: a.textAnswer, score: a.score, isCorrect: a.isCorrect };
    }
  }
  const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder.filter((x): x is string => typeof x === "string") : null;
  const items = buildReview(rows, answerMap, order, attempt.assignment.shuffleOptions, attempt.id);

  return {
    student: attempt.student,
    title: attempt.assignment.exam.title,
    className: attempt.assignment.class?.name ?? null,
    attempt: {
      id: attempt.id,
      attemptNo: attempt.attemptNo,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      deadlineAt: attempt.deadlineAt,
      score: attempt.score,
      tabLeaveCount: attempt.tabLeaveCount,
      voidedAt: attempt.voidedAt,
      voidReason: attempt.voidReason,
    },
    answered: items.filter((i) => i.outcome !== "UNANSWERED").length,
    total: items.length,
    items,
    siblings,
  };
}
