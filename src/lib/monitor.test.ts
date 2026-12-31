import { describe, expect, it } from "vitest";
import { countAnswered, filterPending, formatRemaining, parseShow } from "./monitor";

const NOW = new Date("2026-12-31T10:00:00Z");
const at = (ms: number) => new Date(NOW.getTime() + ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatRemaining", () => {
  it("quá hạn hoặc đúng hạn: đã hết giờ", () => {
    expect(formatRemaining(at(0), NOW)).toBe("đã hết giờ");
    expect(formatRemaining(at(-5 * MIN), NOW)).toBe("đã hết giờ");
  });
  it("dưới 1 phút", () => {
    expect(formatRemaining(at(30_000), NOW)).toBe("còn dưới 1 phút");
  });
  it("tính theo phút, làm tròn lên", () => {
    expect(formatRemaining(at(MIN), NOW)).toBe("còn 1 phút");
    expect(formatRemaining(at(12 * MIN + 1), NOW)).toBe("còn 13 phút");
    expect(formatRemaining(at(59 * MIN), NOW)).toBe("còn 59 phút");
  });
  it("giờ và phút, bỏ phần phút nếu tròn giờ", () => {
    expect(formatRemaining(at(HOUR), NOW)).toBe("còn 1 giờ");
    expect(formatRemaining(at(HOUR + 5 * MIN), NOW)).toBe("còn 1 giờ 5 phút");
    expect(formatRemaining(at(23 * HOUR + 59 * MIN), NOW)).toBe("còn 23 giờ 59 phút");
  });
  it("từ 1 ngày trở lên: ngày và giờ", () => {
    expect(formatRemaining(at(DAY), NOW)).toBe("còn 1 ngày");
    expect(formatRemaining(at(3 * DAY + 2 * HOUR + 10 * MIN), NOW)).toBe("còn 3 ngày 2 giờ");
  });
});

describe("countAnswered", () => {
  const questions = [
    { id: "q1", type: "SINGLE_CHOICE" as const },
    { id: "q2", type: "TRUE_FALSE" as const },
    { id: "q3", type: "SHORT_ANSWER" as const },
  ];

  it("đếm số câu ĐÃ trả lời của từng lượt", () => {
    const m = countAnswered(questions, [
      { attemptId: "a1", questionId: "q1", selected: "opt", textAnswer: null },
      { attemptId: "a1", questionId: "q2", selected: { x: true, y: false }, textAnswer: null },
      { attemptId: "a1", questionId: "q3", selected: null, textAnswer: "7,5" },
      { attemptId: "a2", questionId: "q1", selected: "opt", textAnswer: null },
    ]);
    expect(m.get("a1")).toBe(3);
    expect(m.get("a2")).toBe(1);
    expect(m.get("a3")).toBeUndefined();
  });

  it("câu đã bỏ chọn / để trống không tính", () => {
    const m = countAnswered(questions, [
      { attemptId: "a1", questionId: "q1", selected: null, textAnswer: null },
      { attemptId: "a1", questionId: "q2", selected: {}, textAnswer: null },
      { attemptId: "a1", questionId: "q3", selected: null, textAnswer: "   " },
    ]);
    expect(m.get("a1") ?? 0).toBe(0);
  });

  it("bỏ qua câu không còn thuộc đề", () => {
    const m = countAnswered(questions, [{ attemptId: "a1", questionId: "khong-co", selected: "x", textAnswer: null }]);
    expect(m.get("a1") ?? 0).toBe(0);
  });
});

describe("filterPending / parseShow", () => {
  const rows = [
    { id: 1, state: "SUBMITTED" as const },
    { id: 2, state: "IN_PROGRESS" as const },
    { id: 3, state: "NOT_STARTED" as const },
  ];
  it("pending giữ người chưa nộp (đang làm và chưa làm), giữ nguyên thứ tự", () => {
    expect(filterPending(rows, "pending").map((r) => r.id)).toEqual([2, 3]);
  });
  it("all giữ tất cả", () => {
    expect(filterPending(rows, "all")).toHaveLength(3);
  });
  it("parseShow chỉ nhận pending, còn lại là all", () => {
    expect(parseShow("pending")).toBe("pending");
    expect(parseShow("abc")).toBe("all");
    expect(parseShow(undefined)).toBe("all");
  });
});
