import { describe, expect, it } from "vitest";
import {
  bestScorePerStudent,
  buildGradebook,
  computeQuestionStats,
  scoreHistogram,
  summarizeScores,
  type GradebookAttempt,
  type StatAnswer,
  type StatQuestion,
} from "./stats";

describe("bestScorePerStudent", () => {
  it("lấy điểm cao nhất của từng học sinh, bỏ lượt chưa có điểm", () => {
    const best = bestScorePerStudent([
      { studentId: "a", score: 5 },
      { studentId: "a", score: 8.5 },
      { studentId: "a", score: 3 },
      { studentId: "b", score: null },
      { studentId: "c", score: 0 },
    ]);
    expect(best.get("a")).toBe(8.5);
    expect(best.has("b")).toBe(false);
    expect(best.get("c")).toBe(0);
  });
});

describe("summarizeScores", () => {
  it("tính trung bình, cao nhất, thấp nhất, làm tròn 2 chữ số", () => {
    expect(summarizeScores([10, 5, 6.5])).toEqual({ count: 3, average: 7.17, max: 10, min: 5 });
  });
  it("không có điểm thì trả null, không chia cho 0", () => {
    expect(summarizeScores([])).toEqual({ count: 0, average: null, max: null, min: null });
  });
  it("điểm 0 vẫn được tính", () => {
    expect(summarizeScores([0, 0])).toMatchObject({ average: 0, max: 0, min: 0 });
  });
});

describe("scoreHistogram", () => {
  it("xếp đúng khoảng, 2 điểm thuộc khoảng 2-4, 10 điểm thuộc khoảng cuối", () => {
    const h = scoreHistogram([0, 1.99, 2, 3.99, 4, 5.5, 6, 7.99, 8, 9.99, 10]);
    expect(h.map((b) => b.count)).toEqual([2, 2, 2, 2, 3]);
  });
  it("tổng số cột bằng số điểm, danh sách rỗng ra 5 khoảng 0", () => {
    expect(scoreHistogram([]).map((b) => b.count)).toEqual([0, 0, 0, 0, 0]);
    expect(scoreHistogram([1, 2, 3]).reduce((s, b) => s + b.count, 0)).toBe(3);
  });
  it("điểm ngoài khoảng bị kẹp vào đầu mút, không lỗi", () => {
    expect(scoreHistogram([-1, 11]).map((b) => b.count)).toEqual([1, 0, 0, 0, 1]);
  });
});

describe("buildGradebook", () => {
  const t = (iso: string) => new Date(iso);
  const NOW = t("2026-12-10T00:00:00Z");
  const stu = (id: string, name: string) => ({ id, name, email: `${id}@x.vn` });
  const att = (id: string, studentId: string, attemptNo: number, o: Partial<GradebookAttempt> = {}): GradebookAttempt => ({
    id,
    studentId,
    attemptNo,
    status: "SUBMITTED",
    score: 5,
    startedAt: t("2026-12-09T10:00:00Z"),
    submittedAt: t("2026-12-09T10:25:00Z"),
    deadlineAt: t("2026-12-09T10:45:00Z"),
    tabLeaveCount: 0,
    ...o,
  });

  const members = [stu("a", "An"), stu("b", "Bình"), stu("c", "Chi")];

  it("lượt bị hủy không tính điểm và không làm đổi trạng thái; chỉ có lượt hủy thì vẫn là chưa làm", () => {
    const rows = buildGradebook(
      members,
      [],
      [att("1", "a", 1, { status: "VOIDED", score: 9 }), att("2", "a", 2, { score: 4 }), att("3", "b", 1, { status: "VOIDED", score: 10 })],
      "name",
      NOW,
    );
    const a = rows.find((r) => r.student.id === "a")!;
    const b = rows.find((r) => r.student.id === "b")!;
    expect(a.best).toBe(4);
    expect(a.attempts).toHaveLength(2); // lượt hủy vẫn hiện trong danh sách để giáo viên thấy
    expect(b.best).toBeNull();
    expect(b.state).toBe("NOT_STARTED");
  });

  it("hiện cả học sinh trong lớp chưa làm bài", () => {
    const rows = buildGradebook(members, [], [att("1", "a", 1)], "name", NOW);
    expect(rows.map((r) => [r.student.id, r.state])).toEqual([
      ["a", "SUBMITTED"],
      ["b", "NOT_STARTED"],
      ["c", "NOT_STARTED"],
    ]);
  });
  it("bài mở cho mọi người có mã: lấy học sinh từ các lượt làm", () => {
    const rows = buildGradebook([], [stu("z", "Zoe")], [att("1", "z", 1)], "name", NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0].student.name).toBe("Zoe");
  });
  it("không trùng học sinh khi vừa là thành viên vừa có trong danh sách phụ", () => {
    expect(buildGradebook(members, [stu("a", "An")], [], "name", NOW)).toHaveLength(3);
  });
  it("liệt kê mọi lượt theo thứ tự, tính điểm cao nhất và số phút", () => {
    const rows = buildGradebook(members, [], [att("2", "a", 2, { score: 9 }), att("1", "a", 1, { score: 4 })], "name", NOW);
    const a = rows.find((r) => r.student.id === "a")!;
    expect(a.attempts.map((x) => x.attemptNo)).toEqual([1, 2]);
    expect(a.best).toBe(9);
    expect(a.attempts[0].minutes).toBe(25);
  });
  it("trạng thái đang làm: lượt dở còn hạn", () => {
    const rows = buildGradebook(members, [], [att("1", "b", 1, { status: "IN_PROGRESS", score: null, submittedAt: null, deadlineAt: t("2026-12-10T01:00:00Z") })], "name", NOW);
    const b = rows.find((r) => r.student.id === "b")!;
    expect(b.state).toBe("IN_PROGRESS");
    expect(b.best).toBeNull();
    expect(b.attempts[0].minutes).toBeNull();
  });
  it("xếp theo điểm: cao xuống thấp, rồi chưa làm ở cuối", () => {
    const rows = buildGradebook(members, [], [att("1", "a", 1, { score: 4 }), att("2", "c", 1, { score: 9 })], "score", NOW);
    expect(rows.map((r) => r.student.id)).toEqual(["c", "a", "b"]);
  });
  it("xếp theo TÊN (từ cuối) rồi mới đến họ, như danh sách lớp ở Việt Nam", () => {
    const rows = buildGradebook(
      [stu("1", "Trần Bình"), stu("2", "Nguyễn An"), stu("3", "Lê Văn Chi"), stu("4", "Phạm Thị An"), stu("5", "Hoàng Em")],
      [],
      [],
      "name",
      NOW,
    );
    expect(rows.map((r) => r.student.name)).toEqual(["Nguyễn An", "Phạm Thị An", "Trần Bình", "Lê Văn Chi", "Hoàng Em"]);
  });
  it("xếp theo tên theo bảng chữ cái tiếng Việt", () => {
    const rows = buildGradebook([stu("1", "Đào"), stu("2", "Đức"), stu("3", "Dũng")], [], [], "name", NOW);
    expect(rows.map((r) => r.student.name)).toEqual(["Dũng", "Đào", "Đức"]);
  });
});

describe("computeQuestionStats", () => {
  const opt = (id: string, label: string, isCorrect: boolean) => ({ id, label, content: `ND ${label}`, isCorrect });
  const single: StatQuestion = { questionId: "q1", type: "SINGLE_CHOICE", correctText: null, options: [opt("a", "A", false), opt("b", "B", true), opt("c", "C", false)] };
  const tf: StatQuestion = { questionId: "q2", type: "TRUE_FALSE", correctText: null, options: [opt("x", "a", true), opt("y", "b", false)] };
  const short: StatQuestion = { questionId: "q3", type: "SHORT_ANSWER", correctText: "4.5", options: [] };
  const a = (questionId: string, selected: unknown, score: number, isCorrect: boolean, textAnswer: string | null = null): StatAnswer => ({ questionId, selected, textAnswer, score, isCorrect });

  it("chọn 1: tỉ lệ đúng và số lượt chọn từng đáp án", () => {
    const [s] = computeQuestionStats(
      [single],
      [a("q1", "b", 1, true), a("q1", "b", 1, true), a("q1", "a", 0, false), a("q1", null, 0, false)],
      4,
    );
    expect(s).toMatchObject({ correct: 2, wrong: 1, unanswered: 1, partial: 0, correctRate: 0.5 });
    expect(s.optionCounts.map((o) => [o.label, o.count, o.isCorrect])).toEqual([
      ["A", 1, false],
      ["B", 2, true],
      ["C", 0, false],
    ]);
  });
  it("Đúng/Sai: phân loại một phần và tỉ lệ đúng từng ý", () => {
    const [s] = computeQuestionStats(
      [tf],
      [a("q2", { x: true, y: false }, 1, true), a("q2", { x: true, y: true }, 0.5, false), a("q2", { x: false }, 0, false)],
      3,
    );
    expect(s).toMatchObject({ correct: 1, partial: 1, wrong: 1, unanswered: 0 });
    expect(s.statementRates.map((r) => [r.label, r.rightRate])).toEqual([
      ["a", 0.67], // 2/3 đúng ý a
      ["b", 0.33], // 1/3 đúng ý b
    ]);
  });
  it("trả lời ngắn: gom các đáp án sai hay gặp nhất (chuẩn hóa dấu phẩy)", () => {
    const [s] = computeQuestionStats(
      [short],
      [a("q3", null, 1, true, "4,5"), a("q3", null, 0, false, "5"), a("q3", null, 0, false, " 5 "), a("q3", null, 0, false, "4,6"), a("q3", null, 0, false, "")],
      5,
    );
    expect(s).toMatchObject({ correct: 1, wrong: 3, unanswered: 1 });
    expect(s.commonWrong).toEqual([
      { text: "5", count: 2 },
      { text: "4.6", count: 1 },
    ]);
  });
  it("câu không có bản ghi nào thì tất cả là chưa làm, không chia cho 0", () => {
    const [s] = computeQuestionStats([single], [], 3);
    expect(s).toMatchObject({ correct: 0, unanswered: 3, correctRate: 0 });
    expect(computeQuestionStats([single], [], 0)[0]).toMatchObject({ correctRate: 0, unanswered: 0 });
  });
  it("tổng 4 loại luôn bằng số lượt đã nộp", () => {
    const [s] = computeQuestionStats([single], [a("q1", "b", 1, true), a("q1", "a", 0, false)], 5);
    expect(s.correct + s.partial + s.wrong + s.unanswered).toBe(5);
  });
  it("bỏ qua bản ghi của câu không thuộc danh sách", () => {
    const stats = computeQuestionStats([single], [a("zzz", "b", 1, true)], 1);
    expect(stats).toHaveLength(1);
    expect(stats[0].correct).toBe(0);
  });
});
