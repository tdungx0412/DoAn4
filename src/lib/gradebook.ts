import "server-only";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";
import { isExpired } from "@/lib/attempt-rules";
import { assignmentStatus } from "@/lib/assignment-status";
import { countAnswered } from "@/lib/monitor";
import {
  bestScorePerStudent,
  buildClassGradebook,
  buildGradebook,
  computeQuestionStats,
  scoreHistogram,
  summarizeScores,
  type GradebookStudent,
} from "@/lib/stats";

const FINALIZE_BATCH = 4;

/** Lượt làm dở đã quá hạn thì chốt luôn, để mọi lượt đều có điểm khi giáo viên xem (không có tác vụ nền). */
async function finalizeOverdue(assignmentIds: readonly string[], now: Date) {
  if (assignmentIds.length === 0) return;
  const open = await db.attempt.findMany({
    where: { assignmentId: { in: [...assignmentIds] }, status: "IN_PROGRESS" },
    select: { id: true, deadlineAt: true },
  });
  const overdue = open.filter((a) => isExpired(a.deadlineAt, now));
  // Chốt theo nhóm nhỏ chạy song song (mỗi lượt khóa dòng riêng): nhanh hơn chốt lần lượt, nhưng không chiếm hết
  // kết nối CSDL (mặc định 10) để các yêu cầu khác của học sinh không phải xếp hàng.
  for (let i = 0; i < overdue.length; i += FINALIZE_BATCH) {
    await Promise.all(overdue.slice(i, i + FINALIZE_BATCH).map((a) => finalizeAttempt(a.id, now)));
  }
}

/**
 * Bảng điểm và thống kê của một bài giao. Chỉ trả về nếu đề của bài giao thuộc giáo viên này
 * (người khác nhận null, như không tồn tại).
 */
export async function getAssignmentResults(
  ownerId: string,
  assignmentId: string,
  sort: "name" | "score" = "name",
  now: Date = new Date(),
) {
  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, exam: { ownerId } },
    select: {
      id: true,
      code: true,
      classId: true,
      durationMin: true,
      maxAttempts: true,
      showAnswers: true,
      isActive: true,
      openAt: true,
      closeAt: true,
      class: { select: { id: true, name: true } },
      exam: {
        select: {
          id: true,
          title: true,
          subject: { select: { name: true } },
          questions: {
            orderBy: { position: "asc" },
            select: {
              points: true,
              question: {
                select: {
                  id: true,
                  type: true,
                  content: true,
                  correctText: true,
                  options: { orderBy: { label: "asc" }, select: { id: true, label: true, content: true, isCorrect: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!assignment) return null;

  await finalizeOverdue([assignmentId], now);

  const [attempts, members, answers] = await Promise.all([
    db.attempt.findMany({
      where: { assignmentId },
      select: {
        id: true,
        studentId: true,
        attemptNo: true,
        status: true,
        score: true,
        startedAt: true,
        submittedAt: true,
        deadlineAt: true,
        tabLeaveCount: true,
        voidReason: true,
        student: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    }),
    assignment.classId
      ? db.classMember.findMany({
          where: { classId: assignment.classId, status: "APPROVED" },
          select: { student: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        })
      : Promise.resolve([]),
    db.answer.findMany({
      where: { attempt: { assignmentId, status: "SUBMITTED" } },
      select: { questionId: true, selected: true, textAnswer: true, score: true, isCorrect: true },
    }),
  ]);

  const memberStudents: GradebookStudent[] = members.map((m) => m.student);
  const attemptStudents: GradebookStudent[] = attempts.map((a) => a.student);
  // Tiến độ của lượt đang làm: số câu đã trả lời (đáp án được lưu ngay mỗi khi học sinh chọn).
  const liveIds = attempts.filter((a) => a.status === "IN_PROGRESS").map((a) => a.id);
  const liveAnswers =
    liveIds.length === 0
      ? []
      : await db.answer.findMany({ where: { attemptId: { in: liveIds } }, select: { attemptId: true, questionId: true, selected: true, textAnswer: true } });
  const answeredBy = countAnswered(
    assignment.exam.questions.map((q) => ({ id: q.question.id, type: q.question.type })),
    liveAnswers,
  );
  const rows = buildGradebook(memberStudents, attemptStudents, attempts, sort, now).map((r) => ({
    ...r,
    attempts: r.attempts.map((t) => ({ ...t, answered: t.status === "IN_PROGRESS" ? (answeredBy.get(t.id) ?? 0) : null })),
  }));

  // Thống kê điểm tính trên điểm đại diện (cao nhất) của từng học sinh, nên làm nhiều lần không làm lệch.
  const bestScores = [...bestScorePerStudent(attempts.filter((a) => a.status === "SUBMITTED")).values()];
  const submittedAttempts = attempts.filter((a) => a.status === "SUBMITTED").length;

  const stats = computeQuestionStats(
    assignment.exam.questions.map((q) => ({
      questionId: q.question.id,
      type: q.question.type,
      options: q.question.options,
      correctText: q.question.correctText,
    })),
    answers,
    submittedAttempts,
  );

  return {
    assignment: {
      id: assignment.id,
      code: assignment.code,
      title: assignment.exam.title,
      subjectName: assignment.exam.subject.name,
      className: assignment.class?.name ?? null,
      classId: assignment.class?.id ?? null,
      durationMin: assignment.durationMin,
      maxAttempts: assignment.maxAttempts,
      questionCount: assignment.exam.questions.length,
      openAt: assignment.openAt,
      closeAt: assignment.closeAt,
      status: assignmentStatus(assignment, now),
    },
    rows,
    counts: {
      total: rows.length,
      submitted: rows.filter((r) => r.state === "SUBMITTED").length,
      inProgress: rows.filter((r) => r.state === "IN_PROGRESS").length,
      notStarted: rows.filter((r) => r.state === "NOT_STARTED").length,
      submittedAttempts,
    },
    summary: summarizeScores(bestScores),
    histogram: scoreHistogram(bestScores),
    questions: assignment.exam.questions.map((q, i) => ({
      position: i + 1,
      points: q.points,
      id: q.question.id,
      type: q.question.type,
      content: q.question.content,
      stat: stats[i],
    })),
  };
}

export type AssignmentResults = NonNullable<Awaited<ReturnType<typeof getAssignmentResults>>>;

/**
 * Bảng điểm cả lớp. Chỉ trả về nếu lớp thuộc giáo viên này (người khác nhận null).
 * Mỗi dòng một học sinh đã được duyệt vào lớp, mỗi cột một bài giao của lớp.
 */
export async function getClassResults(ownerId: string, classId: string, now: Date = new Date()) {
  const cls = await db.class.findFirst({
    where: { id: classId, teacherId: ownerId },
    select: { id: true, name: true, schoolYear: true, subject: { select: { name: true } } },
  });
  if (!cls) return null;

  const assignments = await db.assignment.findMany({
    where: { classId, exam: { ownerId } },
    orderBy: { createdAt: "asc" },
    select: { id: true, exam: { select: { title: true } } },
  });
  await finalizeOverdue(assignments.map((a) => a.id), now);

  const [members, attempts] = await Promise.all([
    db.classMember.findMany({
      where: { classId, status: "APPROVED" },
      select: { student: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    }),
    db.attempt.findMany({
      where: { assignment: { classId, exam: { ownerId } }, status: "SUBMITTED" },
      select: { assignmentId: true, studentId: true, score: true, status: true },
    }),
  ]);

  const columns = assignments.map((a) => ({ id: a.id, title: a.exam.title }));
  const book = buildClassGradebook(members.map((m) => m.student), columns, attempts);
  return { class: cls, columns, book };
}
