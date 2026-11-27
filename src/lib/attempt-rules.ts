import { assignmentStatus, type AssignmentStatus } from "@/lib/assignment-status";

/** Dung sai độ trễ mạng: lưu hoặc nộp sau hạn tối đa chừng này vẫn được nhận. */
export const GRACE_MS = 5_000;

/**
 * Hạn nộp = giờ bắt đầu + thời gian làm bài, nhưng không vượt quá giờ đóng bài
 * (không ai được làm tiếp sau khi bài đã đóng).
 */
export function computeDeadline(startedAt: Date, durationMin: number, closeAt: Date | null): Date {
  const byDuration = new Date(startedAt.getTime() + durationMin * 60_000);
  return closeAt && closeAt < byDuration ? closeAt : byDuration;
}

/** Hết hạn hẳn: quá hạn cộng dung sai, từ đây máy chủ không nhận thêm thao tác lưu nào. */
export function isExpired(deadlineAt: Date, now: Date): boolean {
  return now.getTime() > deadlineAt.getTime() + GRACE_MS;
}

/** Số mili-giây còn lại để hiển thị (không âm). */
export function remainingMs(deadlineAt: Date, now: Date): number {
  return Math.max(0, deadlineAt.getTime() - now.getTime());
}

export type DenyReason = "NOT_MEMBER" | "PENDING_MEMBER" | "NOT_OPEN" | "NO_ATTEMPTS_LEFT";

export type StartDecision =
  | { kind: "resume" }
  | { kind: "start"; attemptNo: number }
  | { kind: "deny"; reason: DenyReason; status?: AssignmentStatus };

export type StartInput = {
  assignment: { isActive: boolean; openAt: Date | null; closeAt: Date | null; classId: string | null; maxAttempts: number };
  membership: "APPROVED" | "PENDING" | null;
  /** Số lượt đã có (cả đang làm dở lẫn đã nộp). */
  attemptsUsed: number;
  /** Có lượt đang làm dở và chưa hết hạn. */
  hasResumable: boolean;
  now?: Date;
};

/**
 * Học sinh bấm "Bắt đầu" thì làm gì: làm tiếp lượt dở, mở lượt mới, hay từ chối.
 * Thứ tự kiểm tra: thuộc lớp -> có lượt dở -> bài đang mở -> còn lượt.
 * Đóng bài thủ công chỉ chặn việc BẮT ĐẦU lượt mới, lượt đang làm dở vẫn được làm tiếp đến hết hạn.
 */
export function decideStart(input: StartInput): StartDecision {
  const { assignment, membership, attemptsUsed, hasResumable } = input;
  const now = input.now ?? new Date();

  if (assignment.classId) {
    if (membership === null) return { kind: "deny", reason: "NOT_MEMBER" };
    if (membership === "PENDING") return { kind: "deny", reason: "PENDING_MEMBER" };
  }
  if (hasResumable) return { kind: "resume" };

  const status = assignmentStatus(assignment, now);
  if (status !== "OPEN") return { kind: "deny", reason: "NOT_OPEN", status };
  if (attemptsUsed >= assignment.maxAttempts) return { kind: "deny", reason: "NO_ATTEMPTS_LEFT" };
  return { kind: "start", attemptNo: attemptsUsed + 1 };
}

export function denyMessage(reason: DenyReason, status?: AssignmentStatus): string {
  switch (reason) {
    case "NOT_MEMBER":
      return "Bài này dành cho một lớp mà bạn chưa tham gia.";
    case "PENDING_MEMBER":
      return "Bạn đang chờ giáo viên duyệt vào lớp nên chưa làm bài được.";
    case "NO_ATTEMPTS_LEFT":
      return "Bạn đã dùng hết số lần làm bài cho phép.";
    case "NOT_OPEN":
      if (status === "SCHEDULED") return "Bài chưa đến giờ mở.";
      if (status === "CLOSED") return "Bài đã đóng.";
      return "Bài hiện đang tạm đóng.";
  }
}
