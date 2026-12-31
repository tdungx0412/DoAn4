import { describe, expect, it } from "vitest";
import { answersVisibility, attemptsLeftForReview } from "./answer-visibility";

describe("attemptsLeftForReview với lượt bị hủy", () => {
  it("lượt bị hủy là lượt đã dùng", () => {
    expect(attemptsLeftForReview(2, [{ status: "SUBMITTED" }, { status: "VOIDED" }])).toBe(0);
    expect(attemptsLeftForReview(3, [{ status: "VOIDED" }, { status: "IN_PROGRESS" }])).toBe(2);
  });
});

describe("attemptsLeftForReview", () => {
  it("lượt đang làm dở KHÔNG được tính là đã dùng xong (không mở đáp án khi đang làm lượt cuối)", () => {
    // Tối đa 2 lượt: đã nộp lượt 1, đang làm lượt 2.
    const left = attemptsLeftForReview(2, [{ status: "SUBMITTED" }, { status: "IN_PROGRESS" }]);
    expect(left).toBeGreaterThan(0);
    expect(answersVisibility("AFTER_SUBMIT", "OPEN", left).kind).toBe("after_last_attempt");
  });

  it("nộp hết lượt thì mới được xem đáp án", () => {
    const left = attemptsLeftForReview(2, [{ status: "SUBMITTED" }, { status: "SUBMITTED" }]);
    expect(left).toBe(0);
    expect(answersVisibility("AFTER_SUBMIT", "OPEN", left).kind).toBe("available");
  });

  it("còn lượt chưa bắt đầu thì chưa xem được; không âm", () => {
    expect(attemptsLeftForReview(3, [{ status: "SUBMITTED" }])).toBe(2);
    expect(attemptsLeftForReview(1, [{ status: "SUBMITTED" }, { status: "SUBMITTED" }])).toBe(0);
  });
});
