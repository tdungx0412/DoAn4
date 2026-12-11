import { describe, expect, it } from "vitest";
import { isAnswerKeyStart, parseAnswerKey, parseInlineAnswer } from "./answer-key";
import type { DocParagraph } from "./types";

const p = (text: string): DocParagraph => ({
  text,
  runs: [{ text, marks: { bold: false, underline: false, color: null, highlight: null, shading: null } }],
  hasMath: false,
  hasImage: false,
});

describe("parseInlineAnswer", () => {
  it("nhận các cách ghi đáp án trong câu", () => {
    expect(parseInlineAnswer("Đáp án: B")).toBe("B");
    expect(parseInlineAnswer("ĐA: b")).toBe("B");
    expect(parseInlineAnswer("Đáp án B")).toBe("B");
    expect(parseInlineAnswer("Đáp án đúng: D.")).toBe("D");
    expect(parseInlineAnswer("Đáp án đúng là C")).toBe("C");
  });
  it("không nhận dòng thường hoặc bảng đáp án nhiều câu", () => {
    expect(parseInlineAnswer("A Đáp án của bài toán")).toBeNull();
    expect(parseInlineAnswer("Đáp án: 1.B 2.C 3.D")).toBeNull();
    expect(parseInlineAnswer("Đáp án")).toBeNull();
  });
});

describe("isAnswerKeyStart", () => {
  it("tiêu đề bảng đáp án hoặc dòng có từ 3 cặp số–chữ", () => {
    expect(isAnswerKeyStart("ĐÁP ÁN")).toBe(true);
    expect(isAnswerKeyStart("Bảng đáp án:")).toBe(true);
    expect(isAnswerKeyStart("1.B 2.C 3.A")).toBe(true);
    expect(isAnswerKeyStart("Đáp án: 1.B 2.C 3.D")).toBe(true);
  });
  it("không nhầm với dòng thường hoặc đáp án một câu", () => {
    expect(isAnswerKeyStart("Câu 1 có 3 ý")).toBe(false);
    expect(isAnswerKeyStart("Đáp án: B")).toBe(false);
    expect(isAnswerKeyStart("C Cả A, B và C")).toBe(false);
    expect(isAnswerKeyStart("A. 1\tB. 2    C. 4   D. 9")).toBe(false);
    expect(isAnswerKeyStart("A 10 B 20 C 30 D 40")).toBe(false);
  });
});

describe("parseAnswerKey", () => {
  const key = (lines: string[]) => Object.fromEntries(parseAnswerKey(lines.map(p)));
  it("các dạng số–chữ thường gặp", () => {
    expect(key(["ĐÁP ÁN", "1.B 2-C 3D 4. a 5)d"])).toEqual({ 1: "B", 2: "C", 3: "D", 4: "A", 5: "D" });
  });
  it("bảng dọc: ô số rồi ô chữ", () => {
    expect(key(["Bảng đáp án", "1", "B", "2", "D"])).toEqual({ 1: "B", 2: "D" });
  });
  it("bảng ngang: hàng số rồi hàng chữ", () => {
    expect(key(["Câu", "1", "2", "3", "Đáp án", "B", "C", "D"])).toEqual({ 1: "B", 2: "C", 3: "D" });
  });
  it("có chữ 'Câu' trước số", () => {
    expect(key(["Câu 1: A", "Câu 2: C"])).toEqual({ 1: "A", 2: "C" });
  });
});

describe("ký hiệu toán học không bị hiểu là bảng đáp án", () => {
  it("2a, 3a, 4a trong đề hình học", () => {
    expect(isAnswerKeyStart("Cho hình chóp S.ABCD có AB = 2a, AD = 3a, SA = 4a. Tính thể tích.")).toBe(false);
    expect(isAnswerKeyStart("Câu 1: Cho AB = 2a, AD = 3a, SA = 4a")).toBe(false);
    expect(isAnswerKeyStart("1B 2C 3D 4A")).toBe(true);
  });
});
