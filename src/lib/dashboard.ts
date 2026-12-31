import "server-only";
import { db } from "@/lib/db";
import { assignmentStatus } from "@/lib/assignment-status";
import { studentAssignmentState } from "@/lib/student-assignment";
import { applyGrant } from "@/lib/attempt-grant";

/** Dữ liệu trang chủ giáo viên. Mọi truy vấn gắn teacherId/ownerId nên chỉ thấy dữ liệu của chính mình. */
export async function getTeacherDashboard(teacherId: string, now: Date = new Date()) {
  const [classCount, questionCount, examCount, assignments, pending, recent] = await Promise.all([
    db.class.count({ where: { teacherId, isArchived: false } }),
    db.question.count({ where: { authorId: teacherId, deletedAt: null } }),
    db.exam.count({ where: { ownerId: teacherId } }),
    // Chỉ lấy bài ĐANG MỞ ngay trong câu truy vấn (cùng điều kiện với assignmentStatus === "OPEN"),
    // và KHÔNG kéo theo các lượt làm: trước đây tải mọi bài giao từ trước tới nay kèm mọi lượt làm chỉ để đếm,
    // nên trang càng ngày càng chậm theo số bài đã giao.
    db.assignment.findMany({
      where: {
        exam: { ownerId: teacherId },
        isActive: true,
        AND: [{ OR: [{ openAt: null }, { openAt: { lte: now } }] }, { OR: [{ closeAt: null }, { closeAt: { gt: now } }] }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        isActive: true,
        openAt: true,
        closeAt: true,
        exam: { select: { title: true } },
        class: { select: { name: true, _count: { select: { members: { where: { status: "APPROVED" } } } } } },
      },
    }),
    db.classMember.findMany({
      where: { status: "PENDING", class: { teacherId } },
      select: { class: { select: { id: true, name: true } } },
    }),
    db.attempt.findMany({
      where: { status: "SUBMITTED", assignment: { exam: { ownerId: teacherId } } },
      orderBy: { submittedAt: "desc" },
      take: 6,
      select: {
        id: true,
        score: true,
        submittedAt: true,
        student: { select: { name: true } },
        assignment: { select: { id: true, exam: { select: { title: true } } } },
      },
    }),
  ]);

  // Bài sắp đóng nhất lên đầu, bài không có giờ đóng xuống cuối.
  const shown = assignments
    .filter((a) => assignmentStatus(a, now) === "OPEN") // lọc lại bằng đúng hàm dùng ở mọi nơi khác
    .sort((x, y) => (x.closeAt?.getTime() ?? Infinity) - (y.closeAt?.getTime() ?? Infinity));
  const top = shown.slice(0, 5);

  // Số học sinh đã nộp: để CSDL đếm (mỗi cặp bài giao + học sinh một dòng), chỉ cho 5 bài được hiển thị.
  const submittedPairs =
    top.length === 0
      ? []
      : await db.attempt.groupBy({
          by: ["assignmentId", "studentId"],
          where: { assignmentId: { in: top.map((a) => a.id) }, status: "SUBMITTED" },
        });
  const submittedCount = new Map<string, number>();
  for (const p of submittedPairs) submittedCount.set(p.assignmentId, (submittedCount.get(p.assignmentId) ?? 0) + 1);

  const openAssignments = top.map((a) => ({
    id: a.id,
    title: a.exam.title,
    className: a.class?.name ?? null,
    closeAt: a.closeAt,
    submittedStudents: submittedCount.get(a.id) ?? 0,
    classSize: a.class?._count.members ?? null,
  }));

  const pendingByClass = new Map<string, { id: string; name: string; count: number }>();
  for (const p of pending) {
    const cur = pendingByClass.get(p.class.id);
    if (cur) cur.count++;
    else pendingByClass.set(p.class.id, { id: p.class.id, name: p.class.name, count: 1 });
  }

  return {
    counts: { classes: classCount, questions: questionCount, exams: examCount, openAssignments: shown.length },
    openAssignments,
    pendingByClass: [...pendingByClass.values()],
    recent,
  };
}

/** Dữ liệu trang chủ học sinh: lượt đang làm dở, bài cần làm trong các lớp, kết quả gần đây. */
export async function getStudentDashboard(studentId: string, now: Date = new Date()) {
  const [inProgress, memberships, recent] = await Promise.all([
    db.attempt.findMany({
      where: { studentId, status: "IN_PROGRESS", deadlineAt: { gt: now } },
      orderBy: { deadlineAt: "asc" },
      select: { id: true, deadlineAt: true, assignment: { select: { exam: { select: { title: true } }, class: { select: { name: true } } } } },
    }),
    db.classMember.findMany({ where: { studentId }, select: { status: true, classId: true } }),
    db.attempt.findMany({
      where: { studentId, status: "SUBMITTED" },
      orderBy: { submittedAt: "desc" },
      take: 4,
      select: { id: true, score: true, submittedAt: true, assignment: { select: { exam: { select: { title: true } } } } },
    }),
  ]);

  const approvedIds = memberships.filter((m) => m.status === "APPROVED").map((m) => m.classId);
  const assignments =
    approvedIds.length === 0
      ? []
      : await db.assignment.findMany({
          where: { classId: { in: approvedIds } },
          select: {
            id: true,
            isActive: true,
            openAt: true,
            closeAt: true,
            maxAttempts: true,
            durationMin: true,
            exam: { select: { title: true } },
            class: { select: { id: true, name: true } },
            attempts: { where: { studentId }, select: { status: true, deadlineAt: true } },
            attemptGrants: { where: { studentId }, select: { extraAttempts: true, closeAt: true } },
          },
        });

  const todo = assignments
    .map(({ attemptGrants, ...a }) => applyGrant(a, attemptGrants[0]))
    .filter((a) => studentAssignmentState(a, a.attempts, now) === "TODO")
    .map((a) => ({
      id: a.id,
      title: a.exam.title,
      classId: a.class!.id,
      className: a.class!.name,
      durationMin: a.durationMin,
      closeAt: a.closeAt,
    }))
    .sort((x, y) => (x.closeAt?.getTime() ?? Infinity) - (y.closeAt?.getTime() ?? Infinity));

  return {
    inProgress,
    todo: todo.slice(0, 5),
    todoTotal: todo.length,
    pendingClasses: memberships.filter((m) => m.status === "PENDING").length,
    hasClass: approvedIds.length > 0,
    recent,
  };
}
