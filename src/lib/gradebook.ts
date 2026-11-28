import "server-only";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";
import { isExpired } from "@/lib/attempt-rules";
import {
  bestScorePerStudent,
  buildGradebook,
  computeQuestionStats,
  scoreHistogram,
  summarizeScores,
  type GradebookStudent,
} from "@/lib/stats";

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

  // Lượt làm dở đã quá hạn thì chốt luôn, để mọi lượt đều có điểm khi giáo viên xem.
  const open = await db.attempt.findMany({ where: { assignmentId, status: "IN_PROGRESS" }, select: { id: true, deadlineAt: true } });
  for (const a of open) if (isExpired(a.deadlineAt, now)) await finalizeAttempt(a.id, now);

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
        student: { select: { id: true, name: true, email: true } },
      },
    }),
    assignment.classId
      ? db.classMember.findMany({
          where: { classId: assignment.classId, status: "APPROVED" },
          select: { student: { select: { id: true, name: true, email: true } } },
        })
      : Promise.resolve([]),
    db.answer.findMany({
      where: { attempt: { assignmentId, status: "SUBMITTED" } },
      select: { questionId: true, selected: true, textAnswer: true, score: true, isCorrect: true },
    }),
  ]);

  const memberStudents: GradebookStudent[] = members.map((m) => m.student);
  const attemptStudents: GradebookStudent[] = attempts.map((a) => a.student);
  const rows = buildGradebook(memberStudents, attemptStudents, attempts, sort, now);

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
