import "server-only";
import { db } from "@/lib/db";
import { isExpired } from "@/lib/attempt-rules";

// Thao tác của GIÁO VIÊN lên lượt làm của học sinh. Mọi truy vấn đưa `ownerId` vào `where`
// (qua `exam.ownerId`) nên giáo viên không động được vào bài của người khác. Đề luyện tập công khai bị loại trừ.

const owned = (ownerId: string) => ({ isPublic: false, exam: { ownerId } }) as const;

const TX_OPTIONS = { maxWait: 15_000, timeout: 20_000 } as const;

export type GrantResult = "saved" | "cleared" | "not_found" | "student_not_found";

/**
 * Đặt (không cộng dồn) số lượt cộng thêm và giờ đóng riêng cho một học sinh của bài giao.
 * 0 lượt và không có giờ đóng riêng thì xóa bản ghi. Học sinh phải là thành viên đã duyệt của lớp
 * (bài giao cho lớp) hoặc đã từng làm bài (bài mở cho mọi người có mã).
 */
export async function setStudentGrant(
  ownerId: string,
  assignmentId: string,
  input: { studentId: string; extraAttempts: number; closeAt: Date | null },
): Promise<GrantResult> {
  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, ...owned(ownerId) },
    select: { id: true, classId: true },
  });
  if (!assignment) return "not_found";

  const eligible = assignment.classId
    ? await db.classMember.findFirst({ where: { classId: assignment.classId, studentId: input.studentId, status: "APPROVED" }, select: { studentId: true } })
    : await db.attempt.findFirst({ where: { assignmentId, studentId: input.studentId }, select: { id: true } });
  if (!eligible) return "student_not_found";

  const where = { assignmentId_studentId: { assignmentId, studentId: input.studentId } };
  if (input.extraAttempts === 0 && input.closeAt === null) {
    await db.attemptGrant.deleteMany({ where: { assignmentId, studentId: input.studentId } });
    return "cleared";
  }
  await db.attemptGrant.upsert({
    where,
    create: { assignmentId, studentId: input.studentId, extraAttempts: input.extraAttempts, closeAt: input.closeAt },
    update: { extraAttempts: input.extraAttempts, closeAt: input.closeAt },
  });
  return "saved";
}

/** Các khoản đã cấp riêng của một bài giao, theo học sinh (để hiện trên bảng điểm). */
export async function listGrants(ownerId: string, assignmentId: string) {
  const rows = await db.attemptGrant.findMany({
    where: { assignmentId, assignment: owned(ownerId) },
    select: { studentId: true, extraAttempts: true, closeAt: true },
  });
  return new Map(rows.map((r) => [r.studentId, r]));
}

export type ExtendResult = { kind: "ok"; deadlineAt: Date } | { kind: "not_found" } | { kind: "not_in_progress" };

/**
 * Cộng thêm phút cho lượt ĐANG LÀM (hạn mới = hạn cũ + số phút; lượt đã trễ hạn nhưng chưa chốt tính từ lúc này).
 * Lượt đã nộp, đã hủy hoặc quá hạn hẳn (đã/đang bị chốt) thì không gia hạn được.
 */
export async function extendAttemptDeadline(
  ownerId: string,
  assignmentId: string,
  attemptId: string,
  minutes: number,
  now: Date = new Date(),
): Promise<ExtendResult> {
  return db.$transaction(async (tx): Promise<ExtendResult> => {
    const attempt = await tx.attempt.findFirst({
      where: { id: attemptId, assignmentId, assignment: owned(ownerId) },
      select: { id: true },
    });
    if (!attempt) return { kind: "not_found" };

    // Khóa dòng để không chen vào giữa lúc học sinh đang nộp / chốt bài.
    const locked = await tx.$queryRaw<{ status: string; deadlineAt: Date }[]>`SELECT status, deadlineAt FROM Attempt WHERE id = ${attemptId} FOR UPDATE`;
    const row = locked[0];
    if (!row || row.status !== "IN_PROGRESS" || isExpired(new Date(row.deadlineAt), now)) return { kind: "not_in_progress" };

    const base = Math.max(new Date(row.deadlineAt).getTime(), now.getTime());
    const deadlineAt = new Date(base + minutes * 60_000);
    await tx.attempt.update({ where: { id: attemptId }, data: { deadlineAt } });
    return { kind: "ok", deadlineAt };
  }, TX_OPTIONS);
}

export type VoidResult = "voided" | "not_found" | "already_voided";

/**
 * Hủy một lượt (đang làm hoặc đã nộp): không tính điểm, bỏ điểm đã lưu, giữ bài làm và lý do để xem lại.
 * Lượt vẫn tính là đã dùng một lượt. Một câu lệnh có điều kiện nên an toàn khi học sinh đang nộp cùng lúc:
 * nếu nộp trước thì lượt đã nộp bị hủy, nếu hủy trước thì việc nộp thấy trạng thái khác IN_PROGRESS và bỏ qua.
 */
export async function voidAttempt(ownerId: string, assignmentId: string, attemptId: string, reason: string, now: Date = new Date()): Promise<VoidResult> {
  const r = await db.attempt.updateMany({
    where: { id: attemptId, assignmentId, assignment: owned(ownerId), status: { not: "VOIDED" } },
    data: { status: "VOIDED", voidedAt: now, voidReason: reason, score: null },
  });
  if (r.count === 1) return "voided";
  const exists = await db.attempt.findFirst({ where: { id: attemptId, assignmentId, assignment: owned(ownerId) }, select: { id: true } });
  return exists ? "already_voided" : "not_found";
}
