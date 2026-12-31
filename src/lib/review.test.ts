import { describe, expect, it } from "vitest";
import { answersVisibility, canRevealAnswers } from "./answer-visibility";
import { buildQuestionViews } from "./attempt-view";
import { buildReview, type ReviewAnswer, type ReviewRow } from "./review";

describe("answersVisibility", () => {
  const ALL = ["OPEN", "SCHEDULED", "CLOSED", "PAUSED"] as const;
  it("AFTER_SUBMIT: hết lượt thì hiện ngay trong mọi trạng thái", () => {
    for (const s of ALL) expect(canRevealAnswers("AFTER_SUBMIT", s, 0)).toBe(true);
  });
  it("AFTER_SUBMIT: còn lượt thì chưa hiện (chống xem đáp án rồi làm lại), trừ khi bài đã đóng hẳn", () => {
    expect(answersVisibility("AFTER_SUBMIT", "OPEN", 1)).toEqual({ kind: "after_last_attempt", attemptsLeft: 1 });
    expect(canRevealAnswers("AFTER_SUBMIT", "PAUSED", 2)).toBe(false); // tạm đóng có thể mở lại
    expect(canRevealAnswers("AFTER_SUBMIT", "CLOSED", 2)).toBe(true); // đóng hẳn: không ai làm thêm được
  });
  it("AFTER_CLOSE: chỉ hiện khi bài đã đóng hẳn, tạm đóng KHÔNG tính", () => {
    expect(canRevealAnswers("AFTER_CLOSE", "OPEN", 0)).toBe(false);
    expect(canRevealAnswers("AFTER_CLOSE", "SCHEDULED", 0)).toBe(false);
    expect(canRevealAnswers("AFTER_CLOSE", "CLOSED", 1)).toBe(true);
    // Tạm đóng: bạn khác có thể đang làm dở, giáo viên có thể mở lại bài.
    expect(canRevealAnswers("AFTER_CLOSE", "PAUSED", 0)).toBe(false);
    expect(answersVisibility("AFTER_CLOSE", "PAUSED", 0)).toEqual({ kind: "after_close" });
  });
  it("NEVER: không bao giờ hiện", () => {
    for (const s of ALL) expect(canRevealAnswers("NEVER", s, 0)).toBe(false);
    expect(answersVisibility("NEVER", "CLOSED", 0)).toEqual({ kind: "never" });
  });
  it("đề luyện tập công khai: AFTER_SUBMIT hiện đáp án ngay dù còn lượt", () => {
    expect(answersVisibility("AFTER_SUBMIT", "OPEN", 19, true)).toEqual({ kind: "available" });
  });
  it("bài giao thường còn lượt vẫn phải đợi hết lượt", () => {
    expect(answersVisibility("AFTER_SUBMIT", "OPEN", 1, false)).toEqual({ kind: "after_last_attempt", attemptsLeft: 1 });
  });
  it("isPublic không mở khóa NEVER và AFTER_CLOSE", () => {
    expect(answersVisibility("NEVER", "OPEN", 5, true)).toEqual({ kind: "never" });
    expect(answersVisibility("AFTER_CLOSE", "OPEN", 5, true)).toEqual({ kind: "after_close" });
  });
  it("giá trị chế độ lạ thì mặc định không hiện (an toàn)", () => {
    expect(canRevealAnswers("HACK" as never, "CLOSED", 0)).toBe(false);
  });
});

const single: ReviewRow = {
  points: 2,
  question: {
    id: "q1",
    type: "SINGLE_CHOICE",
    content: "Câu 1",
    imageUrl: null,
    explanation: "Vì B",
    correctText: null,
    options: ["A", "B", "C", "D"].map((l) => ({ id: `q1-${l}`, label: l, content: `ND ${l}`, isCorrect: l === "B" })),
  },
};
const tf: ReviewRow = {
  points: 4,
  question: {
    id: "q2",
    type: "TRUE_FALSE",
    content: "Câu 2",
    imageUrl: null,
    explanation: null,
    correctText: null,
    options: ["a", "b", "c", "d"].map((l, i) => ({ id: `q2-${l}`, label: l, content: `Ý ${l}`, isCorrect: i % 2 === 0 })),
  },
};
const short: ReviewRow = {
  points: 1,
  question: { id: "q3", type: "SHORT_ANSWER", content: "Câu 3", imageUrl: null, explanation: null, correctText: "4.5", options: [] },
};
const rows = [single, tf, short];
const ans = (selected: unknown, score: number, isCorrect: boolean, textAnswer: string | null = null): ReviewAnswer => ({ selected, textAnswer, score, isCorrect });

describe("buildReview", () => {
  it("phân loại đúng, một phần, sai, chưa làm", () => {
    const items = buildReview(
      rows,
      {
        q1: ans("q1-B", 2, true),
        q2: ans({ "q2-a": true, "q2-b": false, "q2-c": true, "q2-d": true }, 2, false),
        q3: ans(null, 0, false, null),
      },
      null,
      false,
      "att",
    );
    expect(items.map((i) => i.outcome)).toEqual(["CORRECT", "PARTIAL", "UNANSWERED"]);
    expect(items.map((i) => i.earned)).toEqual([2, 2, 0]);
  });
  it("trả lời sai có chọn thì là WRONG, không chọn thì UNANSWERED", () => {
    expect(buildReview([single], { q1: ans("q1-A", 0, false) }, null, false, "att")[0].outcome).toBe("WRONG");
    expect(buildReview([single], {}, null, false, "att")[0].outcome).toBe("UNANSWERED");
  });
  it("chọn 1: đánh dấu đáp án đã chọn và đáp án đúng", () => {
    const [i] = buildReview([single], { q1: ans("q1-A", 0, false) }, null, false, "att");
    expect(i.choices.find((c) => c.chosen)?.label).toBe("A");
    expect(i.choices.find((c) => c.isCorrect)?.label).toBe("B");
    expect(i.explanation).toBe("Vì B");
  });
  it("Đúng/Sai: bạn chọn gì, đáp án đúng là gì, ý chưa chọn là null", () => {
    const [i] = buildReview([tf], { q2: ans({ "q2-a": true, "q2-b": true }, 0.4, false) }, null, false, "att");
    expect(i.statements.map((s) => [s.label, s.chosen, s.correct])).toEqual([
      ["a", true, true],
      ["b", true, false],
      ["c", null, true],
      ["d", null, false],
    ]);
  });
  it("trả lời ngắn: giữ chữ học sinh gõ và đáp án đúng", () => {
    const [i] = buildReview([short], { q3: ans(null, 0, false, "5") }, null, false, "att");
    expect(i.studentText).toBe("5");
    expect(i.correctText).toBe("4.5");
    expect(i.outcome).toBe("WRONG");
  });
  it("theo thứ tự đã lưu của lượt làm", () => {
    expect(buildReview(rows, {}, ["q3", "q1", "q2"], false, "att").map((i) => i.questionId)).toEqual(["q3", "q1", "q2"]);
  });
  it("xáo đáp án: nhãn và thứ tự giống hệt lúc làm bài, đáp án đã chọn trỏ đúng nội dung", () => {
    const viewRows = [{ points: 2, question: { id: "q1", type: "SINGLE_CHOICE" as const, content: "x", imageUrl: null, options: single.question.options.map(({ id, label, content }) => ({ id, label, content })) } }];
    for (const attemptId of ["a1", "a2", "a3", "a4", "a5"]) {
      const view = buildQuestionViews(viewRows, null, true, attemptId)[0];
      const review = buildReview([single], { q1: ans("q1-C", 0, false) }, null, true, attemptId)[0];
      expect(review.choices.map((c) => c.label)).toEqual(view.options.map((o) => o.label));
      expect(review.choices.map((c) => c.content)).toEqual(view.options.map((o) => o.contentHtml));
      expect(review.choices.find((c) => c.chosen)?.content).toBe("ND C");
      expect(review.choices.find((c) => c.isCorrect)?.content).toBe("ND B");
    }
  });
  it("dữ liệu đáp án hỏng không làm lỗi", () => {
    const items = buildReview(rows, { q1: ans(["x"], 0, false), q2: ans("zzz", 0, false), q3: ans({ a: 1 }, 0, false, null) }, null, false, "att");
    expect(items).toHaveLength(3);
    expect(items[1].statements.every((s) => s.chosen === null)).toBe(true);
  });
});
