import type { AssignmentStatus } from "@/lib/assignment-status";

export type ShowAnswersMode = "AFTER_SUBMIT" | "AFTER_CLOSE" | "NEVER";

export type AnswersVisibility =
  | { kind: "available" }
  /** Chưa tới lúc: sẽ hiện sau khi bài đóng. */
  | { kind: "after_close" }
  /** Chưa tới lúc: học sinh còn lượt làm, đáp án hiện khi dùng hết lượt (hoặc bài đóng). */
  | { kind: "after_last_attempt"; attemptsLeft: number }
  | { kind: "never" };

/**
 * Học sinh đã nộp bài thì được thấy đáp án đúng chưa, tùy chế độ giáo viên chọn khi giao bài.
 *  - AFTER_SUBMIT: sau khi nộp, NHƯNG nếu còn lượt làm thì phải đợi dùng hết lượt (hoặc bài đóng hẳn),
 *    nếu không học sinh xem đáp án ở lượt 1 rồi làm lại lấy điểm tối đa.
 *  - AFTER_CLOSE: chỉ khi bài đã ĐÓNG HẲN (quá giờ đóng). Tạm đóng (PAUSED) KHÔNG tính: lúc tạm đóng các bạn
 *    đang làm dở vẫn làm tiếp được, và giáo viên có thể mở lại bài.
 *  - NEVER: không bao giờ.
 * Đề luyện tập công khai (`isPublic`): với AFTER_SUBMIT hiện đáp án ngay sau mỗi lần nộp, vì luyện tập không
 * tính điểm thật và học sinh cần xem lời giải để học. Không mở khóa AFTER_CLOSE hay NEVER.
 * Đây là cổng DUY NHẤT quyết định việc đáp án đúng có được gửi xuống trình duyệt ở trang xem lại.
 *
 * @param attemptsLeft số lượt học sinh này còn được làm (maxAttempts - số lượt đã có, không âm).
 * @param isPublic bài giao thuộc kho đề luyện tập công khai.
 */
export function answersVisibility(
  mode: ShowAnswersMode,
  status: AssignmentStatus,
  attemptsLeft: number,
  isPublic = false,
): AnswersVisibility {
  switch (mode) {
    case "AFTER_SUBMIT":
      if (isPublic) return { kind: "available" };
      // Bài đã đóng hẳn thì không ai làm thêm được nữa, hiện luôn.
      if (status === "CLOSED" || attemptsLeft <= 0) return { kind: "available" };
      return { kind: "after_last_attempt", attemptsLeft };
    case "AFTER_CLOSE":
      return status === "CLOSED" ? { kind: "available" } : { kind: "after_close" };
    case "NEVER":
      return { kind: "never" };
    default:
      // Giá trị lạ trong dữ liệu: coi như không hiện (an toàn mặc định).
      return { kind: "never" };
  }
}

export function canRevealAnswers(mode: ShowAnswersMode, status: AssignmentStatus, attemptsLeft: number, isPublic = false): boolean {
  return answersVisibility(mode, status, attemptsLeft, isPublic).kind === "available";
}
