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
 * Giáo viên tắt thủ công (isActive = false) luôn thắng giờ mở/đóng.
 * Đúng giờ mở thì mở, đúng giờ đóng thì đã đóng.
 */
export function assignmentStatus(a: StatusInput, now: Date = new Date()): AssignmentStatus {
  if (!a.isActive) return "PAUSED";
  if (a.openAt && now < a.openAt) return "SCHEDULED";
  if (a.closeAt && now >= a.closeAt) return "CLOSED";
  return "OPEN";
}

/** Học sinh có được bắt đầu làm bài lúc này không (dùng ở Giai đoạn 4). */
export function canStartNow(a: StatusInput, now: Date = new Date()): boolean {
  return assignmentStatus(a, now) === "OPEN";
}
