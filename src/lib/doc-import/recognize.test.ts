import { describe, expect, it } from "vitest";
import { recognizeQuestions } from "./recognize";
import type { DocParagraph, RunMarks } from "./types";

const NONE: RunMarks = { bold: false, underline: false, color: null, highlight: null, shading: null };
/** Một đoạn một run; `m` là định dạng của cả đoạn. */
const p = (text: string, m: Partial<RunMarks> = {}): DocParagraph => ({ text, runs: [{ text, marks: { ...NONE, ...m } }], hasMath: false, hasImage: false });
const hl = (text: string) => p(text, { highlight: "yellow" });
/** Đoạn gồm nhiều run, mỗi phần tử [chữ, định dạng]. */
const pr = (...parts: [string, Partial<RunMarks>][]): DocParagraph => ({
  text: parts.map(([t]) => t).join(""),
  runs: parts.map(([text, m]) => ({ text, marks: { ...NONE, ...m } })),
  hasMath: false,
  hasImage: false,
});
const one = (paras: DocParagraph[]) => recognizeQuestions(paras).questions[0];

describe("recognizeQuestions", () => {
  it("câu chuẩn với đáp án tô vàng", () => {
    const q = one([p("Câu 1 Những phát minh nào?", { bold: true }), p("A Học thuyết tiến hoá"), p("B Định luật"), p("C Học thuyết tế bào"), hl("D Cả A, B và C")]);
    expect(q).toEqual({
      number: 1,
      content: "Những phát minh nào?",
      options: { A: "Học thuyết tiến hoá", B: "Định luật", C: "Học thuyết tế bào", D: "Cả A, B và C" },
      answer: "D",
      flags: [],
    });
  });

  it("nối dòng bị ngắt ở câu hỏi và phương án, không gắn cờ", () => {
    const q = one([
      p("Câu 8 Phạm trù nào được coi là cơ bản nhất, là xuất phát điểm của chủ nghĩa xã", { bold: true }),
      p("hội khoa học?", { bold: true }),
      p("A Giai cấp công nhân"),
      hl("B Sứ mệnh lịch sử của giai cấp"),
      hl("công nhân"),
      p("C Liên minh giai cấp"),
      p("D Sự chuyển biến lập trường của C. Mác"),
      p("và Ph. Ăngghen"),
    ]);
    expect(q.content).toBe("Phạm trù nào được coi là cơ bản nhất, là xuất phát điểm của chủ nghĩa xã hội khoa học?");
    expect(q.options?.B).toBe("Sứ mệnh lịch sử của giai cấp công nhân");
    expect(q.options?.D).toBe("Sự chuyển biến lập trường của C. Mác và Ph. Ăngghen");
    expect(q.answer).toBe("B");
    expect(q.flags).toEqual([]);
  });

  it("bỏ chữ cái thừa kiểu Aa., Cb. (file chuyển từ PDF)", () => {
    const q = one([p("Câu 141 Cơ sở kinh tế là gì?"), p("A Công nghiệp hóa."), p("Ba. Nâng cao năng suất."), hl("Cb. Phát triển lực lượng sản xuất."), p("Dc. Đẩy mạnh ứng dụng.")]);
    expect(q.options).toEqual({ A: "Công nghiệp hóa.", B: "Nâng cao năng suất.", C: "Phát triển lực lượng sản xuất.", D: "Đẩy mạnh ứng dụng." });
    expect(q.answer).toBe("C");
    expect(q.flags).toEqual(["layout_fixed"]);
  });

  it("chữ cái phương án nằm ở cuối dòng (câu 6 của file mẫu)", () => {
    const q = one([
      p("Câu 6 Những đại biểu tiêu biểu?"),
      p("A Ph. Hêghen, L. Phoiơbắc"),
      p("B A. Smith, D. Ricardo"),
      p("C W. Petty, Th. Malthus"),
      pr(["Xanh Ximông, S. Phuriê, R. Oen", { highlight: "yellow" }], [" ", { highlight: "yellow" }], ["D", { highlight: "yellow" }]),
    ]);
    expect(q.options?.C).toBe("W. Petty, Th. Malthus");
    expect(q.options?.D).toBe("Xanh Ximông, S. Phuriê, R. Oen");
    expect(q.answer).toBe("D");
    expect(q.flags).toEqual(["layout_fixed"]);
  });

  it("không tách nhầm khi phương án cuối đã có", () => {
    const q = one([p("Câu 1 Chọn?"), p("A Một"), p("B Hai"), hl("C Cả A, B"), hl("và D"), p("D Khác")]);
    expect(q.options).toEqual({ A: "Một", B: "Hai", C: "Cả A, B và D", D: "Khác" });
    expect(q.flags).toEqual([]);
  });

  it("dòng nối tiếp bắt đầu bằng chữ cái + dấu chấm không bị hiểu là phương án", () => {
    const q = one([p("Câu 1 Ai?"), p("A Hêghen"), p("B A. Smith,"), p("D. Ricardo"), hl("C W. Petty"), p("D Malthus")]);
    expect(q.options).toEqual({ A: "Hêghen", B: "A. Smith, D. Ricardo", C: "W. Petty", D: "Malthus" });
    expect(q.answer).toBe("C");
  });

  it("bốn phương án trên một dòng", () => {
    const q = one([p("Câu 1 Số nguyên tố chẵn là?"), p("A. 1\tB. 2    C. 4   D. 9"), p("Đáp án: B")]);
    expect(q.options).toEqual({ A: "1", B: "2", C: "4", D: "9" });
    expect(q.answer).toBe("B");
    expect(q.flags).toEqual([]);
  });

  it("hai phương án một dòng, đáp án tô màu riêng một phương án trên dòng đó", () => {
    const q = one([p("Câu 1 Hỏi?"), pr(["A. Một   ", {}], ["B. Hai", { highlight: "yellow" }]), p("C) Ba    D) Bốn")]);
    expect(q.options).toEqual({ A: "Một", B: "Hai", C: "Ba", D: "Bốn" });
    expect(q.answer).toBe("B");
  });

  it("không tách tên viết tắt trong phương án (chữ cái không đúng thứ tự)", () => {
    const q = one([p("Câu 1 Ai?"), p("A. Hêghen"), hl("B. A. Smith, D. Ricardo"), p("C. Petty"), p("D. Malthus")]);
    expect(q.options).toEqual({ A: "Hêghen", B: "A. Smith, D. Ricardo", C: "Petty", D: "Malthus" });
    expect(q.answer).toBe("B");
  });

  it("bỏ phần đầu trước Câu 1 và tiêu đề PHẦN", () => {
    const r = recognizeQuestions([p("TRƯỜNG THPT ABC"), p("Thời gian: 50 phút"), p("PHẦN I. Trắc nghiệm"), p("Câu 1 Hỏi?"), hl("A x"), p("B y"), p("C z"), p("D t")]);
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].content).toBe("Hỏi?");
  });

  it("tiêu đề PHẦN giữa đề không nối vào phương án trước", () => {
    const r = recognizeQuestions([p("Câu 1 Hỏi?"), hl("A x"), p("B y"), p("C z"), p("D t"), p("PHẦN II. Câu trắc nghiệm đúng sai")]);
    expect(r.questions[0].options?.D).toBe("t");
  });

  it("dòng 'Đáp án: B' trong câu", () => {
    const q = one([p("Câu 1 Hỏi?"), p("A x"), p("B y"), p("C z"), p("D t"), p("Đáp án: B")]);
    expect(q.answer).toBe("B");
    expect(q.options?.D).toBe("t");
    expect(q.flags).toEqual([]);
  });

  it("bảng đáp án cuối đề, không nối vào phương án D của câu cuối", () => {
    const r = recognizeQuestions([
      p("Câu 1 Một?"), p("A a"), p("B b"), p("C c"), p("D d"),
      p("Câu 2 Hai?"), p("A a"), p("B b"), p("C c"), p("D d"),
      p("ĐÁP ÁN"), p("1.C 2.A"),
    ]);
    expect(r.questions.map((q) => q.answer)).toEqual(["C", "A"]);
    expect(r.questions[1].options?.D).toBe("d");
  });

  it("bảng đáp án dạng bảng Word (ô số, ô chữ)", () => {
    const r = recognizeQuestions([p("Câu 1 Một?"), p("A a"), p("B b"), p("C c"), p("D d"), p("Bảng đáp án"), p("1"), p("B")]);
    expect(r.questions[0].answer).toBe("B");
  });

  it("các nguồn đáp án mâu thuẫn thì không đoán", () => {
    const q = one([p("Câu 1 Hỏi?"), hl("A x"), p("B y"), p("C z"), p("D t"), p("Đáp án: C")]);
    expect(q.answer).toBeNull();
    expect(q.flags).toEqual(["answer_conflict"]);
  });

  it("các nguồn trùng nhau thì vẫn nhận", () => {
    const q = one([p("Câu 1 Hỏi?"), p("A x"), p("B y"), hl("C z"), p("D t"), p("Đáp án: C")]);
    expect(q.answer).toBe("C");
    expect(q.flags).toEqual([]);
  });

  it("không có đáp án", () => {
    const q = one([p("Câu 1 Hỏi?"), p("A x"), p("B y"), p("C z"), p("D t")]);
    expect(q.answer).toBeNull();
    expect(q.flags).toEqual(["no_answer"]);
  });

  it("in đậm cả 4 phương án thì không tính, gạch chân một phương án thì tính", () => {
    const q = one([
      p("Câu 1 Hỏi?"),
      pr(["A.", { bold: true }], [" x", {}]),
      pr(["B.", { bold: true }], [" y", { underline: true }]),
      pr(["C.", { bold: true }], [" z", {}]),
      pr(["D.", { bold: true }], [" t", {}]),
    ]);
    expect(q.options).toEqual({ A: "x", B: "y", C: "z", D: "t" });
    expect(q.answer).toBe("B");
  });

  it("chỉ chữ cái đáp án được tô màu vẫn tính", () => {
    const q = one([p("Câu 1 Hỏi?"), p("A. x"), p("B. y"), p("C. z"), pr(["D.", { color: "FF0000" }], [" t", {}])]);
    expect(q.answer).toBe("D");
  });

  it("thiếu phương án D", () => {
    const q = one([p("Câu 1 Hỏi?"), hl("A x"), p("B y"), p("C z")]);
    expect(q.options).toBeNull();
    expect(q.flags).toEqual(["missing_options"]);
  });

  it("câu Đúng/Sai a) b) c) d) chưa hỗ trợ", () => {
    const q = one([p("Câu 1 Cho hàm số. Xét các mệnh đề:"), p("a) f(2)=4"), p("b) f'(x)=2x"), p("c) đồng biến"), p("d) f(-1)=1")]);
    expect(q.options).toBeNull();
    expect(q.flags).toEqual(["unsupported_type"]);
  });

  it("câu không có phương án (trả lời ngắn) chưa hỗ trợ", () => {
    expect(one([p("Câu 1 Tính 2+3."), p("Đáp án: 5")]).flags).toEqual(["unsupported_type"]);
  });

  it("ký tự $ và công thức Word", () => {
    const math: DocParagraph = { ...p("A Đáp án công thức"), hasMath: true };
    const q = one([p("Câu 1 Giá $5 là?"), math, hl("B y"), p("C z"), p("D t")]);
    expect(q.flags).toEqual(["has_math", "has_dollar"]);
    expect(q.answer).toBe("B");
  });

  it("cảnh báo số câu không liên tiếp hoặc trùng", () => {
    const block = (n: number) => [p(`Câu ${n} Hỏi?`), hl("A x"), p("B y"), p("C z"), p("D t")];
    expect(recognizeQuestions([...block(1), ...block(2), ...block(4)]).warnings).toHaveLength(1);
    expect(recognizeQuestions([...block(1), ...block(1)]).warnings).toHaveLength(1);
    expect(recognizeQuestions([...block(1), ...block(2)]).warnings).toHaveLength(0);
  });

  it("chấp nhận 'Câu 1:' và 'CÂU 1.' và nội dung ở dòng sau", () => {
    const r = recognizeQuestions([p("CÂU 1."), p("Hỏi gì?"), hl("A x"), p("B y"), p("C z"), p("D t"), p("Câu 2: Hai?"), p("A x"), hl("B y"), p("C z"), p("D t")]);
    expect(r.questions.map((q) => [q.number, q.content, q.answer])).toEqual([
      [1, "Hỏi gì?", "A"],
      [2, "Hai?", "B"],
    ]);
  });
});

describe("đề Toán có hệ số nhân a", () => {
  const block = (n: number, stem: string) => [p(`Câu ${n}: ${stem}`), hl("A. x"), p("B. y"), p("C. z"), p("D. t")];
  it("câu có 2a, 3a, 4a vẫn được đọc, không làm mất câu sau", () => {
    const r = recognizeQuestions([
      ...block(1, "Hỏi?"),
      p("Câu 2: Cho hình chóp có đáy là hình chữ nhật,"),
      p("AB = 2a, AD = 3a, SA = 4a. Tính thể tích."),
      hl("A. x"), p("B. y"), p("C. z"), p("D. t"),
      ...block(3, "Hỏi ba?"),
    ]);
    expect(r.questions.map((q) => [q.number, q.answer, q.flags])).toEqual([[1, "A", []], [2, "A", []], [3, "A", []]]);
    expect(recognizeQuestions(block(1, "AB = 2a, AD = 3a, SA = 4a")).questions).toHaveLength(1);
  });
});

describe("chữ thừa ở cuối đề và chân trang không dính vào phương án", () => {
  const q1 = [p("Câu 1 Một?"), p("A a"), p("B b"), p("C c"), p("D d")];
  it("dòng HẾT và lời dặn thí sinh", () => {
    const r = recognizeQuestions([...q1, p("Đáp án: B"), p("----- HẾT -----"), p("Thí sinh không được sử dụng tài liệu. Cán bộ coi thi không giải thích gì thêm.")]);
    expect(r.questions[0].options?.D).toBe("d");
    expect(r.questions[0].answer).toBe("B");
  });
  it("chân trang PDF ở giữa phương án bị ngắt trang", () => {
    const r = recognizeQuestions([p("Câu 1 Một?"), p("A a"), p("B b"), p("C phần đầu"), p("Trang 1/2 - Mã đề 101"), p("phần sau"), hl("D d")]);
    expect(r.questions[0].options?.C).toBe("phần đầu phần sau");
    expect(r.questions[0].answer).toBe("D");
  });
  it("tiêu đề 'ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI' mở đầu bảng đáp án", () => {
    const r = recognizeQuestions([...q1, p("ĐÁP ÁN VÀ HƯỚNG DẪN GIẢI"), p("1.C"), p("Lời giải: vì c đúng.")]);
    expect(r.questions[0].options?.D).toBe("d");
    expect(r.questions[0].answer).toBe("C");
  });
  it("'Lời giải chi tiết' cũng là phần cuối đề", () => {
    const r = recognizeQuestions([...q1, p("Đáp án: A"), p("Lời giải chi tiết"), p("Câu 1. Vì a đúng nên chọn A.")]);
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].options?.D).toBe("d");
  });
  it("bảng đáp án ngang có ô 'Câu' đầu hàng, không có tiêu đề", () => {
    const r = recognizeQuestions([...q1, p("Câu"), p("1"), p("Đáp án"), p("C")]);
    expect(r.questions[0].options?.D).toBe("d");
    expect(r.questions[0].answer).toBe("C");
  });
});

describe("câu quá dài", () => {
  it("phương án hoặc nội dung quá giới hạn → cờ chặn too_long", () => {
    const q = recognizeQuestions([p("Câu 1 Hỏi?"), hl("A " + "x".repeat(1001)), p("B y"), p("C z"), p("D t")]).questions[0];
    expect(q.flags).toContain("too_long");
    const q2 = recognizeQuestions([p("Câu 1 " + "y".repeat(5001)), hl("A x"), p("B y"), p("C z"), p("D t")]).questions[0];
    expect(q2.flags).toContain("too_long");
  });
});
