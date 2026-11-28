import type { AssignmentStatus } from "@/lib/assignment-status";

export type ShowAnswersMode = "AFTER_SUBMIT" | "AFTER_CLOSE" | "NEVER";

export type AnswersVisibility =
  | { kind: "available" }
  /** Chưa tới lúc: sẽ hiện sau khi bài đóng. */
  | { kind: "after_close" }
  | { kind: "never" };

/**
 * Học sinh đã nộp bài thì được thấy đáp án đúng chưa, tùy chế độ giáo viên chọn khi giao bài.
 *  - AFTER_SUBMIT: ngay sau khi nộp.
 *  - AFTER_CLOSE: khi bài đã đóng (quá giờ đóng, hoặc giáo viên đóng thủ công).
 *  - NEVER: không bao giờ.
 * Đây là cổng DUY NHẤT quyết định việc đáp án đúng có được gửi xuống trình duyệt ở trang xem lại.
 */
export function answersVisibility(mode: ShowAnswersMode, status: AssignmentStatus): AnswersVisibility {
  switch (mode) {
    case "AFTER_SUBMIT":
      return { kind: "available" };
    case "AFTER_CLOSE":
      return status === "CLOSED" || status === "PAUSED" ? { kind: "available" } : { kind: "after_close" };
    case "NEVER":
      return { kind: "never" };
    default:
      // Giá trị lạ trong dữ liệu: coi như không hiện (an toàn mặc định).
      return { kind: "never" };
  }
}

export function canRevealAnswers(mode: ShowAnswersMode, status: AssignmentStatus): boolean {
  return answersVisibility(mode, status).kind === "available";
}
