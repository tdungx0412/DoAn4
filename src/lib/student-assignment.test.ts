import { describe, expect, it } from "vitest";
import { studentAssignmentState } from "./student-assignment";

const t = (iso: string) => new Date(iso);
const NOW = t("2026-12-10T00:00:00Z");
const open = { isActive: true, openAt: null, closeAt: null, maxAttempts: 2 };
const future = t("2026-12-10T01:00:00Z");
const past = t("2026-12-09T00:00:00Z");

describe("studentAssignmentState với lượt bị hủy", () => {
  it("lượt bị hủy tính là đã dùng một lượt: hết lượt thì DONE", () => {
    const attempts = [
      { status: "VOIDED" as const, deadlineAt: future },
      { status: "SUBMITTED" as const, deadlineAt: past },
    ];
    expect(studentAssignmentState(open, attempts, NOW)).toBe("DONE");
  });
  it("chỉ có lượt bị hủy, còn lượt, bài mở: làm lại được", () => {
    expect(studentAssignmentState(open, [{ status: "VOIDED", deadlineAt: future }], NOW)).toBe("DONE_CAN_RETRY");
  });
  it("chỉ có lượt bị hủy, hết lượt: DONE", () => {
    expect(studentAssignmentState({ ...open, maxAttempts: 1 }, [{ status: "VOIDED", deadlineAt: future }], NOW)).toBe("DONE");
  });
});

describe("studentAssignmentState", () => {
  it("chưa làm, bài đang mở: cần làm", () => {
    expect(studentAssignmentState(open, [], NOW)).toBe("TODO");
  });
  it("đang làm dở và còn thời gian", () => {
    expect(studentAssignmentState(open, [{ status: "IN_PROGRESS", deadlineAt: future }], NOW)).toBe("IN_PROGRESS");
  });
  it("làm dở vẫn tiếp tục được dù giáo viên đã tạm đóng bài", () => {
    expect(studentAssignmentState({ ...open, isActive: false }, [{ status: "IN_PROGRESS", deadlineAt: future }], NOW)).toBe("IN_PROGRESS");
  });
  it("đã nộp 1 trong 2 lượt, bài còn mở: có thể làm lại", () => {
    expect(studentAssignmentState(open, [{ status: "SUBMITTED", deadlineAt: past }], NOW)).toBe("DONE_CAN_RETRY");
  });
  it("hết lượt thì chỉ còn xem kết quả", () => {
    expect(
      studentAssignmentState(open, [
        { status: "SUBMITTED", deadlineAt: past },
        { status: "SUBMITTED", deadlineAt: past },
      ], NOW),
    ).toBe("DONE");
  });
  it("đã làm nhưng bài đã đóng hoặc tạm đóng thì không làm lại được", () => {
    const done = [{ status: "SUBMITTED" as const, deadlineAt: past }];
    expect(studentAssignmentState({ ...open, closeAt: past }, done, NOW)).toBe("DONE");
    expect(studentAssignmentState({ ...open, isActive: false }, done, NOW)).toBe("DONE");
  });
  it("lượt dở đã quá hạn được tính là đã làm xong", () => {
    expect(studentAssignmentState(open, [{ status: "IN_PROGRESS", deadlineAt: past }], NOW)).toBe("DONE_CAN_RETRY");
    expect(studentAssignmentState({ ...open, maxAttempts: 1 }, [{ status: "IN_PROGRESS", deadlineAt: past }], NOW)).toBe("DONE");
  });
  it("chưa làm mà bài chưa mở, đã đóng, tạm đóng", () => {
    expect(studentAssignmentState({ ...open, openAt: future }, [], NOW)).toBe("SCHEDULED");
    expect(studentAssignmentState({ ...open, closeAt: past }, [], NOW)).toBe("OVERDUE");
    expect(studentAssignmentState({ ...open, isActive: false }, [], NOW)).toBe("PAUSED");
  });
});
