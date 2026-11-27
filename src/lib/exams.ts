import "server-only";
import { db } from "@/lib/db";
import { totalPoints } from "@/lib/exam-scoring";

/** Danh sách đề của một giáo viên. */
export async function listExams(ownerId: string) {
  const exams = await db.exam.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      subject: { select: { name: true } },
      questions: { select: { points: true } },
      _count: { select: { assignments: true } },
    },
  });
  return exams.map((e) => ({
    id: e.id,
    title: e.title,
    createdAt: e.createdAt,
    subjectName: e.subject.name,
    questionCount: e.questions.length,
    totalPoints: totalPoints(e.questions.map((q) => q.points)),
    assignmentCount: e._count.assignments,
  }));
}

/** Đề kèm danh sách câu (theo thứ tự), chỉ trả về nếu là đề của giáo viên này. */
export async function getExamForEdit(ownerId: string, examId: string) {
  const exam = await db.exam.findFirst({
    where: { id: examId, ownerId },
    include: {
      subject: { select: { id: true, name: true } },
      questions: {
        orderBy: { position: "asc" },
        select: {
          position: true,
          points: true,
          question: {
            select: { id: true, type: true, content: true, imageUrl: true, level: true, topic: true, deletedAt: true },
          },
        },
      },
      _count: { select: { assignments: true } },
    },
  });
  if (!exam) return null;
  return {
    ...exam,
    locked: exam._count.assignments > 0,
    totalPoints: totalPoints(exam.questions.map((q) => q.points)),
  };
}

/** Đề kèm đầy đủ câu hỏi và đáp án đúng, CHỈ dùng cho giáo viên xem trước. */
export async function getExamForPreview(ownerId: string, examId: string) {
  return db.exam.findFirst({
    where: { id: examId, ownerId },
    include: {
      subject: { select: { name: true } },
      questions: {
        orderBy: { position: "asc" },
        select: {
          position: true,
          points: true,
          question: {
            select: {
              id: true,
              type: true,
              content: true,
              imageUrl: true,
              explanation: true,
              correctText: true,
              options: { orderBy: { label: "asc" }, select: { label: true, content: true, isCorrect: true } },
            },
          },
        },
      },
    },
  });
}

/** Kiểm tra quyền sở hữu và trạng thái khóa của đề (dùng ở đầu mỗi thao tác sửa). */
export async function getOwnedExamState(ownerId: string, examId: string) {
  const exam = await db.exam.findFirst({
    where: { id: examId, ownerId },
    select: { id: true, subjectId: true, _count: { select: { assignments: true } } },
  });
  if (!exam) return null;
  return { id: exam.id, subjectId: exam.subjectId, locked: exam._count.assignments > 0 };
}
