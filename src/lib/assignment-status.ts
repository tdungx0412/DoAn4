export type AssignmentStatus = "OPEN" | "SCHEDULED" | "CLOSED" | "PAUSED";

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  OPEN: "Đang mở",
  SCHEDULED: "Chưa đến giờ mở",
  CLOSED: "Đã đóng",
  PAUSED: "Tạm đóng",
};

type StatusInput = { isActive: boolean; openAt: Date | null; closeAt: Date | null };

/**
 * Trạng thái của bài giao tại thời điểm `now`.
 * Quá giờ đóng thì ĐÃ ĐÓNG, kể cả khi giáo viên đã tắt thủ công: nếu để "tạm đóng" thắng thì bài tạm đóng rồi quá hạn
 * sẽ kẹt ở "tạm đóng" mãi và chế độ "hiện đáp án sau khi đóng" không bao giờ đến lúc mở.
 * Còn lại, tắt thủ công (isActive = false) thắng giờ mở. Đúng giờ mở thì mở, đúng giờ đóng thì đã đóng.
 */
export function assignmentStatus(a: StatusInput, now: Date = new Date()): AssignmentStatus {
  if (a.closeAt && now >= a.closeAt) return "CLOSED";
  if (!a.isActive) return "PAUSED";
  if (a.openAt && now < a.openAt) return "SCHEDULED";
  return "OPEN";
}

/** Học sinh có được bắt đầu làm bài lúc này không (dùng ở Giai đoạn 4). */
export function canStartNow(a: StatusInput, now: Date = new Date()): boolean {
  return assignmentStatus(a, now) === "OPEN";
}
