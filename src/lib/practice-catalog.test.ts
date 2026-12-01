import { describe, expect, it } from "vitest";
import { buildPracticeCatalog, compareSubjectNames, pickSubject, type PracticeExamRow, type StudentAttemptRow } from "./practice-catalog";

const exam = (over: Partial<PracticeExamRow> = {}): PracticeExamRow => ({
  assignmentId: "a1",
  subjectId: "toan",
  topic: "Đạo hàm",
  title: "Toán – Đạo hàm",
  questionCount: 40,
  durationMin: 90,
  maxAttempts: 20,
  ...over,
});

describe("pickSubject", () => {
  it("id lạ hoặc thiếu thì lấy môn đầu", () => {
    expect(pickSubject(["a", "b"], "zzz")).toBe("a");
    expect(pickSubject(["a", "b"], undefined)).toBe("a");
    expect(pickSubject(["a", "b"], "b")).toBe("b");
    expect(pickSubject([], "a")).toBeNull();
  });
});

describe("buildPracticeCatalog", () => {
  it("bestScore lấy điểm cao nhất của lượt đã nộp, bỏ lượt đang làm", () => {
    const attempts: StudentAttemptRow[] = [
      { assignmentId: "a1", status: "SUBMITTED", score: 6.5 },
      { assignmentId: "a1", status: "SUBMITTED", score: 8.25 },
      { assignmentId: "a1", status: "IN_PROGRESS", score: null },
    ];
    const [group] = buildPracticeCatalog([exam()], attempts, "toan");
    expect(group.exams[0]).toMatchObject({ bestScore: 8.25, attemptsUsed: 3, inProgress: true, attemptsLeft: 17 });
  });

  it("chưa làm: bestScore null, attemptsUsed 0, attemptsLeft = maxAttempts", () => {
    const [group] = buildPracticeCatalog([exam()], [], "toan");
    expect(group.exams[0]).toMatchObject({ bestScore: null, attemptsUsed: 0, inProgress: false, attemptsLeft: 20 });
  });

  it("đã dùng hết 20 lượt: attemptsLeft 0", () => {
    const attempts = Array.from({ length: 20 }, () => ({ assignmentId: "a1", status: "SUBMITTED" as const, score: 5 }));
    expect(buildPracticeCatalog([exam()], attempts, "toan")[0].exams[0].attemptsLeft).toBe(0);
  });

  it("không lẫn lượt làm của đề khác", () => {
    const attempts: StudentAttemptRow[] = [{ assignmentId: "khac", status: "SUBMITTED", score: 10 }];
    expect(buildPracticeCatalog([exam()], attempts, "toan")[0].exams[0]).toMatchObject({ bestScore: null, attemptsUsed: 0 });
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
    );
    expect(groups.map((g) => g.topic)).toEqual(["Tích phân", "Đạo hàm", "Khác"]);
    expect(groups[0].exams.map((e) => e.assignmentId)).toEqual(["a1", "a3"]);
  });

  it("chỉ lấy đề của subjectId được chọn", () => {
    const groups = buildPracticeCatalog([exam({ assignmentId: "a1" }), exam({ assignmentId: "a2", subjectId: "ly" })], [], "ly");
    expect(groups.flatMap((g) => g.exams.map((e) => e.assignmentId))).toEqual(["a2"]);
  });
});

describe("compareSubjectNames", () => {
  it("xếp theo thứ tự môn thi, môn lạ xếp sau theo tên", () => {
    const names = ["Tin học", "Môn mới", "Toán", "Hóa học", "Ẩm thực"];
    expect([...names].sort(compareSubjectNames)).toEqual(["Toán", "Hóa học", "Tin học", "Ẩm thực", "Môn mới"]);
  });
});
