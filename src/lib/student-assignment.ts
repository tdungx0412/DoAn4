import { assignmentStatus } from "@/lib/assignment-status";

export type StudentAssignmentState =
  | "IN_PROGRESS" // đang làm dở, còn thời gian
  | "DONE" // đã làm xong, không làm thêm được
  | "DONE_CAN_RETRY" // đã làm xong, còn lượt và bài còn mở
  | "TODO" // chưa làm, đang mở
  | "SCHEDULED" // chưa đến giờ mở
  | "OVERDUE" // chưa làm mà bài đã đóng
  | "PAUSED"; // giáo viên tạm đóng

export const STUDENT_STATE_LABEL: Record<StudentAssignmentState, string> = {
  IN_PROGRESS: "Đang làm dở",
  DONE: "Đã làm",
  DONE_CAN_RETRY: "Đã làm",
  TODO: "Chưa làm",
  SCHEDULED: "Chưa đến giờ mở",
  OVERDUE: "Quá hạn",
  PAUSED: "Tạm đóng",
};

type AssignmentInput = { isActive: boolean; openAt: Date | null; closeAt: Date | null; maxAttempts: number };
type AttemptInput = { status: "IN_PROGRESS" | "SUBMITTED" | "VOIDED"; deadlineAt: Date };

/** Trạng thái của một bài giao đối với một học sinh, dựa trên các lượt đã làm. */
export function studentAssignmentState(
  assignment: AssignmentInput,
  attempts: readonly AttemptInput[],
  now: Date = new Date(),
): StudentAssignmentState {
  if (attempts.some((a) => a.status === "IN_PROGRESS" && now < a.deadlineAt)) return "IN_PROGRESS";

  // Lượt dở đã quá hạn sẽ được chốt, nên tính là đã làm xong. Lượt bị giáo viên hủy cũng là một lượt đã dùng.
  const completed = attempts.filter((a) => a.status !== "IN_PROGRESS" || now >= a.deadlineAt).length;
  const status = assignmentStatus(assignment, now);

  if (completed > 0) {
    return status === "OPEN" && attempts.length < assignment.maxAttempts ? "DONE_CAN_RETRY" : "DONE";
  }
  switch (status) {
    case "OPEN":
      return "TODO";
    case "SCHEDULED":
      return "SCHEDULED";
    case "CLOSED":
      return "OVERDUE";
    case "PAUSED":
      return "PAUSED";
  }
}
