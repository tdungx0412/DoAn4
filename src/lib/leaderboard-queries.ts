import "server-only";
import { db } from "@/lib/db";
import { buildLeaderboard, LEADERBOARD_SIZE, type Leaderboard, type LeaderboardMode } from "@/lib/leaderboard";

/** Lượt đã nộp của một bài giao: chỉ các trường cần để xếp hạng (tên + email để xếp tên ổn định, email không ra ngoài). */
async function submittedAttempts(assignmentId: string, mode: LeaderboardMode) {
  const rows = await db.attempt.findMany({
    where: { assignmentId, status: "SUBMITTED", ...(mode === "first" ? { attemptNo: 1 } : {}) },
    select: { attemptNo: true, studentId: true, score: true, status: true, startedAt: true, submittedAt: true, student: { select: { name: true, email: true, avatarUrl: true } } },
  });
  return rows.map((r) => ({
    attemptNo: r.attemptNo,
    studentId: r.studentId,
    name: r.student.name,
    email: r.student.email,
    avatarUrl: r.student.avatarUrl,
    score: r.score,
    status: r.status,
    startedAt: r.startedAt,
    submittedAt: r.submittedAt,
  }));
}

/** Đề luyện tập công khai chỉ xếp theo lần làm đầu (xem LeaderboardMode); bài giao của giáo viên xếp theo lượt tốt nhất. */
const modeOf = (a: { isPublic: boolean }): LeaderboardMode => (a.isPublic ? "first" : "best");

/**
 * Bảng xếp hạng cho HỌC SINH. Trả null (và KHÔNG đọc điểm người khác) khi: bài không tồn tại, giáo viên tắt bảng xếp hạng,
 * hoặc học sinh chưa có lượt đã nộp. Có lượt đã nộp nghĩa là học sinh đã được phép vào bài (startAttempt đã kiểm tra lớp).
 */
export async function getLeaderboardForStudent(studentId: string, assignmentId: string): Promise<Leaderboard | null> {
  const assignment = await db.assignment.findUnique({ where: { id: assignmentId }, select: { showLeaderboard: true, isPublic: true } });
  if (!assignment?.showLeaderboard) return null;
  const mine = await db.attempt.count({ where: { assignmentId, studentId, status: "SUBMITTED" } });
  if (mine === 0) return null;
  return buildLeaderboard(await submittedAttempts(assignmentId, modeOf(assignment)), studentId, LEADERBOARD_SIZE, modeOf(assignment));
}

/** Bảng xếp hạng cho GIÁO VIÊN chủ bài (như học sinh thấy) kèm trạng thái bật/tắt. Bài của người khác thì null. */
export async function getLeaderboardForTeacher(ownerId: string, assignmentId: string): Promise<{ visible: boolean; board: Leaderboard } | null> {
  const assignment = await db.assignment.findFirst({ where: { id: assignmentId, exam: { ownerId } }, select: { showLeaderboard: true, isPublic: true } });
  if (!assignment) return null;
  return { visible: assignment.showLeaderboard, board: buildLeaderboard(await submittedAttempts(assignmentId, modeOf(assignment)), null, LEADERBOARD_SIZE, modeOf(assignment)) };
}
