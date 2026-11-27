import "server-only";
import { db } from "@/lib/db";

/** Các bài giao của một giáo viên (qua chủ sở hữu của đề). */
export async function listAssignments(ownerId: string) {
  return db.assignment.findMany({
    where: { exam: { ownerId } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      code: true,
      isActive: true,
      openAt: true,
      closeAt: true,
      durationMin: true,
      createdAt: true,
      exam: { select: { title: true, subject: { select: { name: true } } } },
      class: { select: { name: true } },
      _count: { select: { attempts: true } },
    },
  });
}

/** Một bài giao, chỉ trả về nếu đề của nó thuộc giáo viên này. */
export async function getAssignment(ownerId: string, assignmentId: string) {
  return db.assignment.findFirst({
    where: { id: assignmentId, exam: { ownerId } },
    include: {
      exam: { select: { id: true, title: true, subject: { select: { name: true } }, _count: { select: { questions: true } } } },
      class: { select: { id: true, name: true } },
      _count: { select: { attempts: true } },
    },
  });
}

/** Đề có thể giao (phải có ít nhất một câu). */
export async function listAssignableExams(ownerId: string) {
  const exams = await db.exam.findMany({
    where: { ownerId, questions: { some: {} } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, subject: { select: { name: true } }, _count: { select: { questions: true } } },
  });
  return exams.map((e) => ({ id: e.id, title: e.title, subjectName: e.subject.name, questionCount: e._count.questions }));
}

/** Lớp đang hoạt động của giáo viên (lớp lưu trữ không giao bài mới được). */
export async function listActiveClasses(ownerId: string) {
  return db.class.findMany({
    where: { teacherId: ownerId, isArchived: false },
    orderBy: { name: "asc" },
    select: { id: true, name: true, schoolYear: true },
  });
}
