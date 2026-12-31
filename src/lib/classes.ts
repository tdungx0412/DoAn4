import "server-only";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";
import { isExpired } from "@/lib/attempt-rules";
import { applyGrant } from "@/lib/attempt-grant";

/** Danh sách lớp của một giáo viên (chỉ lớp của chính họ). */
export async function listTeacherClasses(teacherId: string, includeArchived = false) {
  return db.class.findMany({
    where: { teacherId, ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      schoolYear: true,
      joinCode: true,
      isArchived: true,
      subject: { select: { name: true } },
      _count: { select: { members: { where: { status: "APPROVED" } } } },
    },
  });
}

/** Chi tiết một lớp, chỉ trả về nếu đúng là lớp của giáo viên này. */
export async function getTeacherClass(teacherId: string, classId: string) {
  return db.class.findFirst({
    where: { id: classId, teacherId },
    include: {
      subject: { select: { id: true, name: true } },
      members: {
        orderBy: { joinedAt: "asc" },
        select: {
          status: true,
          joinedAt: true,
          student: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      },
    },
  });
}

/** Các lớp mà học sinh đã vào hoặc đang chờ duyệt. */
export async function listStudentClasses(studentId: string) {
  return db.classMember.findMany({
    where: { studentId },
    orderBy: { joinedAt: "desc" },
    select: {
      status: true,
      class: {
        select: {
          id: true,
          name: true,
          schoolYear: true,
          isArchived: true,
          subject: { select: { name: true } },
          teacher: { select: { name: true, avatarUrl: true } },
        },
      },
    },
  });
}

export async function listSubjects() {
  return db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/**
 * Các bài được giao trong một lớp, kèm các lượt làm của CHÍNH học sinh này.
 * Chỉ thành viên đã được duyệt mới xem được (người khác nhận null, như không tồn tại).
 */
export async function getStudentClassDetail(studentId: string, classId: string, now: Date = new Date()) {
  const membership = await db.classMember.findUnique({
    where: { classId_studentId: { classId, studentId } },
    select: {
      status: true,
      class: { select: { id: true, name: true, schoolYear: true, isArchived: true, subject: { select: { name: true } }, teacher: { select: { name: true, avatarUrl: true } } } },
    },
  });
  if (!membership || membership.status !== "APPROVED") return null;

  const load = () =>
    db.assignment.findMany({
      where: { classId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        isActive: true,
        openAt: true,
        closeAt: true,
        durationMin: true,
        maxAttempts: true,
        exam: { select: { title: true, _count: { select: { questions: true } } } },
        attempts: {
          where: { studentId },
          orderBy: { attemptNo: "asc" },
          select: { id: true, status: true, score: true, attemptNo: true, deadlineAt: true },
        },
        attemptGrants: { where: { studentId }, select: { extraAttempts: true, closeAt: true } },
      },
    });

  let assignments = await load();

  // Lượt làm dở đã quá hạn thì chốt luôn để học sinh thấy điểm thay vì "đang làm".
  const overdue = assignments.flatMap((a) => a.attempts.filter((t) => t.status === "IN_PROGRESS" && isExpired(t.deadlineAt, now)));
  if (overdue.length > 0) {
    for (const t of overdue) await finalizeAttempt(t.id, now);
    assignments = await load();
  }

  // Điều kiện làm bài thực sự của học sinh này (giáo viên có thể đã cấp thêm lượt / giờ đóng riêng).
  return {
    class: membership.class,
    assignments: assignments.map(({ attemptGrants, ...a }) => applyGrant(a, attemptGrants[0])),
  };
}
