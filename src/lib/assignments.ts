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

/**
 * Sửa giờ mở, giờ đóng, số lần làm tối đa. Chỉ bài của giáo viên này và KHÔNG phải đề luyện tập công khai của kho đề.
 * Lượt đang làm không bị ảnh hưởng: mỗi lượt đã lưu sẵn hạn nộp riêng lúc bắt đầu.
 */
export async function updateAssignmentWindow(
  ownerId: string,
  assignmentId: string,
  data: { openAt: Date | null; closeAt: Date | null; maxAttempts: number },
): Promise<"ok" | "not_found"> {
  const r = await db.assignment.updateMany({
    where: { id: assignmentId, isPublic: false, exam: { ownerId } },
    data: { openAt: data.openAt, closeAt: data.closeAt, maxAttempts: data.maxAttempts },
  });
  return r.count === 1 ? "ok" : "not_found";
}

/**
 * Xóa bài giao CHƯA có lượt làm nào. Đã có học sinh làm thì không xóa (mất điểm của họ), chỉ đóng bài.
 * Điều kiện "chưa có lượt" nằm ngay trong câu xóa; nếu có học sinh bắt đầu làm chen vào giữa chừng thì khóa ngoại
 * của CSDL chặn lại (Attempt → Assignment không cascade), ta coi như "đã có lượt làm".
 */
export async function deleteAssignmentIfEmpty(ownerId: string, assignmentId: string): Promise<"deleted" | "has_attempts" | "not_found"> {
  try {
    const r = await db.assignment.deleteMany({
      where: { id: assignmentId, isPublic: false, exam: { ownerId }, attempts: { none: {} } },
    });
    if (r.count === 1) return "deleted";
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === "P2003")) throw error;
    return "has_attempts";
  }
  const still = await db.assignment.findFirst({
    where: { id: assignmentId, isPublic: false, exam: { ownerId } },
    select: { id: true },
  });
  return still ? "has_attempts" : "not_found";
}
