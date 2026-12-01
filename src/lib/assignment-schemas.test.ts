import { describe, expect, it } from "vitest";
import { CreateExamSchema, ExamSchema, parseAssignmentForm } from "./assignment-schemas";

const NOW = new Date("2026-12-01T00:00:00Z"); // 07:00 giờ VN

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const valid = {
  examId: "e1",
  classId: "c1",
  openAt: "2026-12-02T07:00",
  closeAt: "2026-12-05T21:00",
  durationMin: "90",
  maxAttempts: "1",
  showAnswers: "AFTER_SUBMIT",
  shuffleQuestions: "on",
};

describe("parseAssignmentForm", () => {
  it("chấp nhận cấu hình hợp lệ và đổi giờ VN sang Date", () => {
    const r = parseAssignmentForm(form(valid), NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.classId).toBe("c1");
      expect(r.data.openAt?.toISOString()).toBe("2026-12-02T00:00:00.000Z");
      expect(r.data.closeAt?.toISOString()).toBe("2026-12-05T14:00:00.000Z");
      expect(r.data.durationMin).toBe(90);
      expect(r.data.shuffleQuestions).toBe(true);
      expect(r.data.shuffleOptions).toBe(false);
    }
  });
  it("ô bảng xếp hạng được tích thì showLeaderboard = true", () => {
    const r = parseAssignmentForm(form({ ...valid, showLeaderboard: "on" }), NOW);
    expect(r.ok && r.data.showLeaderboard).toBe(true);
  });
  it("bỏ tích ô bảng xếp hạng thì showLeaderboard = false", () => {
    const r = parseAssignmentForm(form(valid), NOW);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.showLeaderboard).toBe(false);
  });
  it("giờ mở, giờ đóng, lớp đều tùy chọn", () => {
    const r = parseAssignmentForm(form({ ...valid, classId: "open", openAt: "", closeAt: "" }), NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.classId).toBeUndefined();
      expect(r.data.openAt).toBeUndefined();
      expect(r.data.closeAt).toBeUndefined();
    }
  });
  it("giờ đóng phải sau giờ mở", () => {
    const r = parseAssignmentForm(form({ ...valid, openAt: "2026-12-05T21:00", closeAt: "2026-12-02T07:00" }), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.closeAt).toBeDefined();
  });
  it("giờ đóng không được ở quá khứ", () => {
    const r = parseAssignmentForm(form({ ...valid, openAt: "", closeAt: "2026-11-30T10:00" }), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.closeAt).toBeDefined();
  });
  it("giới hạn thời gian làm bài và số lần làm", () => {
    for (const durationMin of ["0", "4", "301", "abc", "", "90.5", "-10"]) {
      expect(parseAssignmentForm(form({ ...valid, durationMin }), NOW).ok).toBe(false);
    }
    for (const maxAttempts of ["0", "21", "x", ""]) {
      expect(parseAssignmentForm(form({ ...valid, maxAttempts }), NOW).ok).toBe(false);
    }
    expect(parseAssignmentForm(form({ ...valid, durationMin: "5", maxAttempts: "20" }), NOW).ok).toBe(true);
    expect(parseAssignmentForm(form({ ...valid, durationMin: "300" }), NOW).ok).toBe(true);
  });
  it("từ chối chế độ hiện đáp án lạ, thiếu đề, giờ sai định dạng", () => {
    expect(parseAssignmentForm(form({ ...valid, showAnswers: "ALWAYS" }), NOW).ok).toBe(false);
    expect(parseAssignmentForm(form({ ...valid, examId: "" }), NOW).ok).toBe(false);
    expect(parseAssignmentForm(form({ ...valid, openAt: "ngày mai" }), NOW).ok).toBe(false);
  });
  it("trả đủ lỗi nhiều trường cùng lúc", () => {
    const r = parseAssignmentForm(form({ ...valid, examId: "", durationMin: "0", maxAttempts: "0" }), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errors).sort()).toEqual(["durationMin", "examId", "maxAttempts"]);
    }
  });
});

describe("ExamSchema", () => {
  it("kiểm tra tên và mô tả", () => {
    expect(ExamSchema.safeParse({ title: "Đề 1", description: "" }).success).toBe(true);
    expect(ExamSchema.safeParse({ title: "A" }).success).toBe(false);
    expect(ExamSchema.safeParse({ title: "x".repeat(151) }).success).toBe(false);
    expect(ExamSchema.safeParse({ title: "Đề 1", description: "x".repeat(2001) }).success).toBe(false);
  });
  it("tạo đề bắt buộc có môn", () => {
    expect(CreateExamSchema.safeParse({ title: "Đề 1", subjectId: "" }).success).toBe(false);
    expect(CreateExamSchema.safeParse({ title: "Đề 1", subjectId: "s1" }).success).toBe(true);
  });
});
