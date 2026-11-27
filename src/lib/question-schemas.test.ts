import { describe, expect, it } from "vitest";
import { parseQuestionForm } from "./question-schemas";

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const base = { subjectId: "sub1", content: "Tính $1+1$", level: "THONG_HIEU" };

const single = {
  ...base,
  type: "SINGLE_CHOICE",
  option_A: "1",
  option_B: "2",
  option_C: "3",
  option_D: "4",
  correct: "B",
};

const trueFalse = {
  ...base,
  type: "TRUE_FALSE",
  tf_a: "Ý a",
  tf_b: "Ý b",
  tf_c: "Ý c",
  tf_d: "Ý d",
  tfCorrect_a: "true",
  tfCorrect_b: "false",
  tfCorrect_c: "true",
  tfCorrect_d: "false",
};

describe("SINGLE_CHOICE", () => {
  it("chấp nhận câu hợp lệ và đánh dấu đúng một đáp án", () => {
    const r = parseQuestionForm(form(single));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.options.map((o) => o.label)).toEqual(["A", "B", "C", "D"]);
      expect(r.data.options.filter((o) => o.isCorrect).map((o) => o.label)).toEqual(["B"]);
      expect(r.data.correctText).toBeUndefined();
    }
  });
  it("từ chối khi chưa chọn đáp án đúng", () => {
    const r = parseQuestionForm(form({ ...single, correct: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.correct).toBeDefined();
  });
  it("từ chối đáp án đúng ngoài A-D", () => {
    expect(parseQuestionForm(form({ ...single, correct: "E" })).ok).toBe(false);
  });
  it("từ chối khi bỏ trống một phương án và chỉ ra phương án nào", () => {
    const r = parseQuestionForm(form({ ...single, option_C: "   " }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.option_C).toBeDefined();
      expect(r.errors.option_A).toBeUndefined();
    }
  });
});

describe("TRUE_FALSE", () => {
  it("chấp nhận 4 ý và lưu đúng/sai từng ý", () => {
    const r = parseQuestionForm(form(trueFalse));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.options.map((o) => [o.label, o.isCorrect])).toEqual([
        ["a", true],
        ["b", false],
        ["c", true],
        ["d", false],
      ]);
    }
  });
  it("từ chối khi thiếu lựa chọn Đúng/Sai ở một ý", () => {
    const { tfCorrect_c: _omit, ...rest } = trueFalse;
    void _omit;
    const r = parseQuestionForm(form(rest));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.tfCorrect_c).toBeDefined();
  });
  it("từ chối giá trị Đúng/Sai không hợp lệ", () => {
    expect(parseQuestionForm(form({ ...trueFalse, tfCorrect_a: "maybe" })).ok).toBe(false);
  });
});

describe("SHORT_ANSWER", () => {
  const short = { ...base, type: "SHORT_ANSWER", correctText: " -3,5 " };
  it("chuẩn hóa dấu phẩy và khoảng trắng khi lưu", () => {
    const r = parseQuestionForm(form(short));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.correctText).toBe("-3.5");
      expect(r.data.options).toEqual([]);
    }
  });
  it("từ chối đáp án không phải số hoặc để trống", () => {
    expect(parseQuestionForm(form({ ...short, correctText: "abc" })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...short, correctText: "" })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...short, correctText: "12345678901" })).ok).toBe(false);
  });
});

describe("trường chung", () => {
  it("từ chối nội dung trống, môn trống, mức độ sai", () => {
    expect(parseQuestionForm(form({ ...single, content: "  " })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...single, subjectId: "" })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...single, level: "KHO" })).ok).toBe(false);
  });
  it("từ chối dạng câu hỏi không biết", () => {
    expect(parseQuestionForm(form({ ...single, type: "ESSAY" })).ok).toBe(false);
  });
  it("chỉ nhận đường dẫn ảnh do hệ thống sinh, chặn URL ngoài", () => {
    const ok = "/api/uploads/123e4567-e89b-12d3-a456-426614174000.png";
    expect(parseQuestionForm(form({ ...single, imageUrl: ok })).ok).toBe(true);
    expect(parseQuestionForm(form({ ...single, imageUrl: "https://evil.example/x.png" })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...single, imageUrl: "/api/uploads/../../.env" })).ok).toBe(false);
    expect(parseQuestionForm(form({ ...single, imageUrl: "javascript:alert(1)" })).ok).toBe(false);
  });
  it("trường tùy chọn để trống thì bỏ qua", () => {
    const r = parseQuestionForm(form({ ...single, imageUrl: "", explanation: "", topic: "" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.imageUrl).toBeUndefined();
      expect(r.data.explanation).toBeUndefined();
      expect(r.data.topic).toBeUndefined();
    }
  });
  it("trả đủ lỗi của nhiều trường cùng lúc", () => {
    const r = parseQuestionForm(form({ ...single, content: "", option_A: "", correct: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.content).toBeDefined();
      expect(r.errors.option_A).toBeDefined();
      expect(r.errors.correct).toBeDefined();
    }
  });
});
