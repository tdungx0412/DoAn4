import { describe, expect, it } from "vitest";
import { gradeAttempt, gradeQuestion, type GradingQuestion } from "./grading";

const single = (id: string, points = 1, correct = "B"): GradingQuestion => ({
  id,
  type: "SINGLE_CHOICE",
  points,
  correctText: null,
  options: ["A", "B", "C", "D"].map((l) => ({ id: `${id}-${l}`, isCorrect: l === correct })),
});

const tf = (id: string, points = 1): GradingQuestion => ({
  id,
  type: "TRUE_FALSE",
  points,
  correctText: null,
  // đáp án đúng: a=Đúng, b=Sai, c=Đúng, d=Sai
  options: [
    { id: `${id}-a`, isCorrect: true },
    { id: `${id}-b`, isCorrect: false },
    { id: `${id}-c`, isCorrect: true },
    { id: `${id}-d`, isCorrect: false },
  ],
});

const short = (id: string, correctText: string | null, points = 1): GradingQuestion => ({
  id,
  type: "SHORT_ANSWER",
  points,
  correctText,
  options: [],
});

const ans = (selected: unknown, textAnswer: string | null = null) => ({ selected, textAnswer });

describe("SINGLE_CHOICE", () => {
  const q = single("q1", 2);
  it("đúng thì được trọn điểm", () => {
    const g = gradeQuestion(q, ans("q1-B"));
    expect(g).toMatchObject({ score: 2, isCorrect: true, answered: true });
  });
  it("sai thì 0 điểm", () => {
    expect(gradeQuestion(q, ans("q1-A"))).toMatchObject({ score: 0, isCorrect: false, answered: true });
  });
  it("không trả lời thì 0 điểm và chưa làm", () => {
    expect(gradeQuestion(q, undefined)).toMatchObject({ score: 0, isCorrect: false, answered: false });
    expect(gradeQuestion(q, ans(null))).toMatchObject({ score: 0, answered: false });
    expect(gradeQuestion(q, ans(""))).toMatchObject({ score: 0, answered: false });
  });
  it("id lạ hoặc sai kiểu dữ liệu thì tính là sai, không lỗi", () => {
    expect(gradeQuestion(q, ans("khong-co")).score).toBe(0);
    expect(gradeQuestion(q, ans(["q1-B"])).score).toBe(0);
    expect(gradeQuestion(q, ans({ "q1-B": true })).score).toBe(0);
    expect(gradeQuestion(q, ans(123)).score).toBe(0);
  });
  it("id đáp án của câu khác không ăn điểm câu này", () => {
    expect(gradeQuestion(q, ans("q2-B")).score).toBe(0);
  });
});

describe("TRUE_FALSE (thang 0 / 10% / 25% / 50% / 100%)", () => {
  const q = tf("t", 1);
  const pick = (a: boolean, b: boolean, c: boolean, d: boolean) =>
    ans({ "t-a": a, "t-b": b, "t-c": c, "t-d": d });

  it("đúng cả 4 ý thì trọn điểm", () => {
    expect(gradeQuestion(q, pick(true, false, true, false))).toMatchObject({ score: 1, isCorrect: true });
  });
  it("đúng 3 ý thì 50%", () => {
    expect(gradeQuestion(q, pick(true, false, true, true))).toMatchObject({ score: 0.5, isCorrect: false });
  });
  it("đúng 2 ý thì 25%", () => {
    expect(gradeQuestion(q, pick(true, false, false, true)).score).toBe(0.25);
  });
  it("đúng 1 ý thì 10%", () => {
    expect(gradeQuestion(q, pick(true, true, false, true)).score).toBe(0.1);
  });
  it("đúng 0 ý thì 0 điểm nhưng vẫn là đã làm", () => {
    expect(gradeQuestion(q, pick(false, true, false, true))).toMatchObject({ score: 0, answered: true });
  });
  it("nhân với điểm của câu (câu 2 điểm đúng 3 ý = 1 điểm)", () => {
    expect(gradeQuestion(tf("t", 2), pick(true, false, true, true)).score).toBe(1);
    expect(gradeQuestion(tf("t", 2.5), pick(true, false, false, true)).score).toBe(0.63); // 0.625 làm tròn 2 chữ số
  });
  it("ý chưa chọn tính là sai", () => {
    expect(gradeQuestion(q, ans({ "t-a": true })).score).toBe(0.1);
    expect(gradeQuestion(q, ans({ "t-a": true, "t-b": false })).score).toBe(0.25);
  });
  it("chưa chọn ý nào thì chưa làm", () => {
    expect(gradeQuestion(q, undefined)).toMatchObject({ score: 0, answered: false });
    expect(gradeQuestion(q, ans({}))).toMatchObject({ score: 0, answered: false });
    expect(gradeQuestion(q, ans(null))).toMatchObject({ score: 0, answered: false });
  });
  it("khóa lạ và giá trị không phải boolean bị bỏ qua", () => {
    expect(gradeQuestion(q, ans({ "t-a": true, "x-a": true, "t-b": "false", "t-c": 1 })).score).toBe(0.1);
    expect(gradeQuestion(q, ans(["t-a"])).score).toBe(0);
    expect(gradeQuestion(q, ans("t-a")).score).toBe(0);
  });
});

describe("SHORT_ANSWER", () => {
  const q = short("s", "-3.5", 1);
  it("so khớp theo giá trị số, bỏ qua khác biệt dấu phẩy, khoảng trắng, số 0 thừa", () => {
    for (const given of ["-3,5", "-3.5", " -3,50 ", "-3.500"]) {
      expect(gradeQuestion(q, ans(null, given))).toMatchObject({ score: 1, isCorrect: true });
    }
  });
  it("sai giá trị thì 0 điểm", () => {
    expect(gradeQuestion(q, ans(null, "3,5")).score).toBe(0);
    expect(gradeQuestion(q, ans(null, "-3,6")).score).toBe(0);
    expect(gradeQuestion(q, ans(null, "abc")).score).toBe(0);
  });
  it("để trống thì chưa làm", () => {
    expect(gradeQuestion(q, undefined).answered).toBe(false);
    expect(gradeQuestion(q, ans(null, "")).answered).toBe(false);
    expect(gradeQuestion(q, ans(null, "   ")).answered).toBe(false);
  });
  it("không có đáp án đúng trong dữ liệu thì không ai được điểm", () => {
    expect(gradeQuestion(short("s", null), ans(null, "5")).score).toBe(0);
  });
});

describe("gradeAttempt", () => {
  const questions = [single("a", 2.5), tf("b", 2.5), short("c", "12", 2.5), single("d", 2.5)];

  it("làm đúng hết thì 10 điểm", () => {
    const g = gradeAttempt(questions, {
      a: ans("a-B"),
      b: ans({ "b-a": true, "b-b": false, "b-c": true, "b-d": false }),
      c: ans(null, "12"),
      d: ans("d-B"),
    });
    expect(g).toMatchObject({ rawScore: 10, maxScore: 10, score10: 10, correctCount: 4, answeredCount: 4 });
  });
  it("bài trống thì 0 điểm", () => {
    expect(gradeAttempt(questions, {})).toMatchObject({ rawScore: 0, score10: 0, correctCount: 0, answeredCount: 0 });
  });
  it("điểm hỗn hợp cộng đúng", () => {
    const g = gradeAttempt(questions, {
      a: ans("a-B"), // 2.5
      b: ans({ "b-a": true, "b-b": false, "b-c": true, "b-d": true }), // 3 ý = 50% = 1.25
      c: ans(null, "13"), // 0
    });
    expect(g.rawScore).toBe(3.75);
    expect(g.score10).toBe(3.75);
    expect(g.correctCount).toBe(1);
    expect(g.answeredCount).toBe(3);
  });
  it("quy về thang 10 khi tổng điểm đề khác 10", () => {
    const qs = [single("a", 1), single("b", 1), single("c", 1)];
    const g = gradeAttempt(qs, { a: ans("a-B"), b: ans("b-B") });
    expect(g.maxScore).toBe(3);
    expect(g.score10).toBe(6.67);
  });
  it("đề 40 câu, đúng 30 câu 0,25 điểm = 7,5 điểm", () => {
    const qs = Array.from({ length: 40 }, (_, i) => single(`q${i}`, 0.25));
    const answers = Object.fromEntries(qs.slice(0, 30).map((q) => [q.id, ans(`${q.id}-B`)]));
    const g = gradeAttempt(qs, answers);
    expect(g.rawScore).toBe(7.5);
    expect(g.score10).toBe(7.5);
  });
  it("đề không có câu nào thì 0 điểm, không chia cho 0", () => {
    expect(gradeAttempt([], {})).toMatchObject({ maxScore: 0, score10: 0, correctCount: 0 });
  });
  it("đáp án của câu không thuộc đề bị bỏ qua", () => {
    const g = gradeAttempt([single("a", 1)], { a: ans("a-B"), zzz: ans("zzz-B") });
    expect(g.items).toHaveLength(1);
    expect(g.rawScore).toBe(1);
  });
});
