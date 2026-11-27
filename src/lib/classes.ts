import "server-only";
import { db } from "@/lib/db";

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
          student: { select: { id: true, name: true, email: true } },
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
          teacher: { select: { name: true } },
        },
      },
    },
  });
}

export async function listSubjects() {
  return db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
}
