import { describe, expect, it } from "vitest";
import { buildPracticeCatalog, compareSubjectNames, countLearnProgress, pickSubject, type PracticeExamRow, type StudentAttemptRow } from "./practice-catalog";

const exam = (over: Partial<PracticeExamRow> = {}): PracticeExamRow => ({
  assignmentId: "a1",
  subjectId: "toan",
  topic: "Đạo hàm",
  title: "Toán – Đạo hàm",
  questionCount: 40,
  durationMin: 90,
  maxAttempts: 20,
  isActive: true,
  ...over,
});

describe("countLearnProgress", () => {
  const inExam = new Map([
    ["a1", new Set(["q1", "q2", "q3"])],
    ["a2", new Set(["q9"])],
  ]);
  it("đếm số câu đã luyện và số câu đúng theo từng đề", () => {
    const counts = countLearnProgress(
      [
        { assignmentId: "a1", questionId: "q1", isCorrect: true },
        { assignmentId: "a1", questionId: "q2", isCorrect: false },
        { assignmentId: "a2", questionId: "q9", isCorrect: true },
      ],
      inExam,
    );
    expect(counts.get("a1")).toEqual({ answered: 2, correct: 1 });
    expect(counts.get("a2")).toEqual({ answered: 1, correct: 1 });
  });
  it("bỏ qua câu đã bị gỡ khỏi đề (dòng luyện mồ côi)", () => {
    const counts = countLearnProgress(
      [
        { assignmentId: "a1", questionId: "q1", isCorrect: true },
        { assignmentId: "a1", questionId: "da-go", isCorrect: true },
      ],
      inExam,
    );
    expect(counts.get("a1")).toEqual({ answered: 1, correct: 1 });
  });
  it("đề không còn câu nào khớp thì không có tiến độ", () => {
    const counts = countLearnProgress([{ assignmentId: "a3", questionId: "q1", isCorrect: true }], inExam);
    expect(counts.has("a3")).toBe(false);
  });
});

describe("pickSubject", () => {
  it("id lạ hoặc thiếu thì lấy môn đầu", () => {
    expect(pickSubject(["a", "b"], "zzz")).toBe("a");
    expect(pickSubject(["a", "b"], undefined)).toBe("a");
    expect(pickSubject(["a", "b"], "b")).toBe("b");
    expect(pickSubject([], "a")).toBeNull();
  });
});

const NOW = new Date("2026-12-01T03:00:00Z");
const LATER = new Date(NOW.getTime() + 60 * 60_000); // còn hạn
const EARLIER = new Date(NOW.getTime() - 60 * 60_000); // đã quá hạn từ lâu
const sub = (score: number): StudentAttemptRow => ({ assignmentId: "a1", status: "SUBMITTED", score, deadlineAt: EARLIER });

describe("buildPracticeCatalog", () => {
  it("chưa nộp lần nào thì canLearn false (lượt đang làm không tính)", () => {
    const inProgress: StudentAttemptRow = { assignmentId: "a1", status: "IN_PROGRESS", score: null, deadlineAt: LATER };
    expect(buildPracticeCatalog([exam()], [], "toan", NOW)[0].exams[0].canLearn).toBe(false);
    expect(buildPracticeCatalog([exam()], [inProgress], "toan", NOW)[0].exams[0].canLearn).toBe(false);
  });

  it("đề tạm đóng: không luyện được nhưng vẫn giữ tiến độ luyện", () => {
    const counts = new Map([["a1", { answered: 5, correct: 4 }]]);
    const card = buildPracticeCatalog([exam({ isActive: false })], [sub(7)], "toan", NOW, counts)[0].exams[0];
    expect(card).toMatchObject({ isActive: false, canLearn: false, learn: { answered: 5, correct: 4 }, bestScore: 7 });
  });

  it("đã nộp thì canLearn true", () => {
    expect(buildPracticeCatalog([exam()], [sub(5)], "toan", NOW)[0].exams[0].canLearn).toBe(true);
  });

  it("learnCounts gắn đúng đề, đề không có thì learn null", () => {
    const counts = new Map([["a2", { answered: 12, correct: 9 }]]);
    const [group] = buildPracticeCatalog([exam({ assignmentId: "a1" }), exam({ assignmentId: "a2" })], [], "toan", NOW, counts);
    expect(group.exams.find((e) => e.assignmentId === "a1")?.learn).toBeNull();
    expect(group.exams.find((e) => e.assignmentId === "a2")?.learn).toEqual({ answered: 12, correct: 9 });
  });

  it("bestScore lấy điểm cao nhất của lượt đã nộp, bỏ lượt đang làm", () => {
    const attempts: StudentAttemptRow[] = [
      sub(6.5),
      sub(8.25),
      { assignmentId: "a1", status: "IN_PROGRESS", score: null, deadlineAt: LATER },
    ];
    const [group] = buildPracticeCatalog([exam()], attempts, "toan", NOW);
    expect(group.exams[0]).toMatchObject({ bestScore: 8.25, attemptsUsed: 3, inProgress: true, attemptsLeft: 17 });
  });

  it("chưa làm: bestScore null, attemptsUsed 0, attemptsLeft = maxAttempts", () => {
    const [group] = buildPracticeCatalog([exam()], [], "toan", NOW);
    expect(group.exams[0]).toMatchObject({ bestScore: null, attemptsUsed: 0, inProgress: false, attemptsLeft: 20 });
  });

  it("đã dùng hết 20 lượt: attemptsLeft 0", () => {
    const attempts = Array.from({ length: 20 }, () => sub(5));
    expect(buildPracticeCatalog([exam()], attempts, "toan", NOW)[0].exams[0].attemptsLeft).toBe(0);
  });

  it("lượt IN_PROGRESS đã quá hạn (chưa được chốt) không tính là đang làm", () => {
    const attempts: StudentAttemptRow[] = [sub(7), { assignmentId: "a1", status: "IN_PROGRESS", score: null, deadlineAt: EARLIER }];
    expect(buildPracticeCatalog([exam()], attempts, "toan", NOW)[0].exams[0]).toMatchObject({ inProgress: false, attemptsUsed: 2, attemptsLeft: 18 });
  });

  it("lượt thứ 20 bỏ dở đã quá hạn: hết lượt, không hiện nút Làm tiếp", () => {
    const attempts: StudentAttemptRow[] = [
      ...Array.from({ length: 19 }, () => sub(5)),
      { assignmentId: "a1", status: "IN_PROGRESS", score: null, deadlineAt: EARLIER },
    ];
    expect(buildPracticeCatalog([exam()], attempts, "toan", NOW)[0].exams[0]).toMatchObject({ inProgress: false, attemptsLeft: 0 });
  });

  it("lượt còn trong thời gian du di 5 giây sau hạn vẫn làm tiếp được (giống startAttempt)", () => {
    const attempts: StudentAttemptRow[] = [{ assignmentId: "a1", status: "IN_PROGRESS", score: null, deadlineAt: new Date(NOW.getTime() - 2_000) }];
    expect(buildPracticeCatalog([exam()], attempts, "toan", NOW)[0].exams[0].inProgress).toBe(true);
  });

  it("không lẫn lượt làm của đề khác", () => {
    const attempts: StudentAttemptRow[] = [{ assignmentId: "khac", status: "SUBMITTED", score: 10, deadlineAt: EARLIER }];
    expect(buildPracticeCatalog([exam()], attempts, "toan", NOW)[0].exams[0]).toMatchObject({ bestScore: null, attemptsUsed: 0 });
  });

  it("nhóm theo topic, giữ thứ tự xuất hiện; topic null vào nhóm 'Khác'", () => {
    const groups = buildPracticeCatalog(
      [
        exam({ assignmentId: "a1", topic: "Tích phân" }),
        exam({ assignmentId: "a2", topic: "Đạo hàm" }),
        exam({ assignmentId: "a3", topic: "Tích phân" }),
        exam({ assignmentId: "a4", topic: null }),
      ],
      [],
      "toan",
      NOW,
    );
    expect(groups.map((g) => g.topic)).toEqual(["Tích phân", "Đạo hàm", "Khác"]);
    expect(groups[0].exams.map((e) => e.assignmentId)).toEqual(["a1", "a3"]);
  });

  it("chỉ lấy đề của subjectId được chọn", () => {
    const groups = buildPracticeCatalog([exam({ assignmentId: "a1" }), exam({ assignmentId: "a2", subjectId: "ly" })], [], "ly", NOW);
    expect(groups.flatMap((g) => g.exams.map((e) => e.assignmentId))).toEqual(["a2"]);
  });
});

describe("compareSubjectNames", () => {
  it("xếp theo thứ tự môn thi, môn lạ xếp sau theo tên", () => {
    const names = ["Tin học", "Môn mới", "Toán", "Hóa học", "Ẩm thực"];
    expect([...names].sort(compareSubjectNames)).toEqual(["Toán", "Hóa học", "Tin học", "Ẩm thực", "Môn mới"]);
  });
});
