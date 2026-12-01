import { describe, expect, it } from "vitest";
import { firstUnanswered, learnAccess, learnFeedback, summarizeLearn, type FeedbackQuestion } from "./learn-rules";

const PUB = { isPublic: true, isActive: true, classId: null, showAnswers: "AFTER_SUBMIT" as const };

describe("learnAccess", () => {
  it("đề luyện tập đang mở và đã nộp 1 lần thì được luyện", () => {
    expect(learnAccess(PUB, 1)).toBe("ok");
  });
  it("bài giao không công khai hoặc gắn lớp thì không phải đề luyện tập", () => {
    expect(learnAccess({ ...PUB, isPublic: false }, 3)).toBe("not_practice");
    expect(learnAccess({ ...PUB, classId: "c1" }, 3)).toBe("not_practice");
  });
  it("đề bị tắt thì đóng", () => {
    expect(learnAccess({ ...PUB, isActive: false }, 3)).toBe("closed");
  });
  it("chưa nộp lần nào thì phải làm bài trước", () => {
    expect(learnAccess(PUB, 0)).toBe("need_attempt");
  });
  it("đề không cho hiện đáp án (theo answer-visibility) thì không luyện được", () => {
    expect(learnAccess({ ...PUB, showAnswers: "NEVER" }, 3)).toBe("answers_hidden");
    expect(learnAccess({ ...PUB, showAnswers: "AFTER_CLOSE" }, 3)).toBe("answers_hidden");
  });
  it("thứ tự ưu tiên: không công khai → đóng → chưa nộp", () => {
    expect(learnAccess({ ...PUB, isPublic: false, isActive: false }, 0)).toBe("not_practice");
    expect(learnAccess({ ...PUB, isActive: false }, 0)).toBe("closed");
  });
});

describe("summarizeLearn", () => {
  const ids = Array.from({ length: 40 }, (_, i) => `q${i}`);
  it("đề không có câu nào", () => {
    expect(summarizeLearn([], [])).toEqual({ total: 0, answered: 0, correct: 0, correctRate: null, done: false });
  });
  it("đã làm 12 câu, đúng 9", () => {
    const answers = ids.slice(0, 12).map((questionId, i) => ({ questionId, isCorrect: i < 9 }));
    expect(summarizeLearn(ids, answers)).toEqual({ total: 40, answered: 12, correct: 9, correctRate: 0.75, done: false });
  });
  it("làm đủ câu thì done", () => {
    const answers = ids.map((questionId) => ({ questionId, isCorrect: true }));
    expect(summarizeLearn(ids, answers).done).toBe(true);
  });
  it("bỏ qua câu trả lời của câu không còn trong đề", () => {
    const s = summarizeLearn(["a", "b"], [
      { questionId: "a", isCorrect: true },
      { questionId: "da-go", isCorrect: true },
    ]);
    expect(s).toMatchObject({ total: 2, answered: 1, correct: 1, done: false });
  });
});

describe("firstUnanswered", () => {
  it("trả về câu chưa làm đầu tiên, hết câu thì về 0", () => {
    expect(firstUnanswered(["a", "b", "c"], new Set(["a"]))).toBe(1);
    expect(firstUnanswered(["a", "b", "c"], new Set(["a", "c"]))).toBe(1);
    expect(firstUnanswered(["a", "b", "c"], new Set(["a", "b", "c"]))).toBe(0);
    expect(firstUnanswered(["a", "b", "c"], new Set())).toBe(0);
  });
});

describe("learnFeedback", () => {
  const single: FeedbackQuestion = {
    id: "s",
    type: "SINGLE_CHOICE",
    correctText: null,
    options: [
      { id: "A", isCorrect: false },
      { id: "B", isCorrect: true },
      { id: "C", isCorrect: false },
      { id: "D", isCorrect: false },
    ],
  };
  it("chọn 1: đúng và sai, đáp án đúng là B", () => {
    expect(learnFeedback(single, { selected: "B", textAnswer: null })).toEqual({ isCorrect: true, correctOptionIds: ["B"], correctText: null });
    expect(learnFeedback(single, { selected: "C", textAnswer: null })).toEqual({ isCorrect: false, correctOptionIds: ["B"], correctText: null });
  });

  const tf: FeedbackQuestion = {
    id: "t",
    type: "TRUE_FALSE",
    correctText: null,
    options: [
      { id: "a", isCorrect: true },
      { id: "b", isCorrect: false },
      { id: "c", isCorrect: true },
      { id: "d", isCorrect: false },
    ],
  };
  it("Đúng/Sai: đủ 4 ý đúng mới tính đúng; correctOptionIds là các ý mang giá trị Đúng", () => {
    const all = learnFeedback(tf, { selected: { a: true, b: false, c: true, d: false }, textAnswer: null });
    expect(all).toEqual({ isCorrect: true, correctOptionIds: ["a", "c"], correctText: null });
    expect(learnFeedback(tf, { selected: { a: true, b: false, c: true, d: true }, textAnswer: null }).isCorrect).toBe(false);
  });

  it("trả lời ngắn: 7,77 khớp 7.77, trả về đáp án đúng", () => {
    const sa: FeedbackQuestion = { id: "x", type: "SHORT_ANSWER", correctText: "7.77", options: [] };
    expect(learnFeedback(sa, { selected: null, textAnswer: "7,77" })).toEqual({ isCorrect: true, correctOptionIds: [], correctText: "7.77" });
    expect(learnFeedback(sa, { selected: null, textAnswer: "7" }).isCorrect).toBe(false);
  });
});
