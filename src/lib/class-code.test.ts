import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, CODE_LENGTH, generateCode, isValidCodeFormat, normalizeCode } from "./class-code";

describe("generateCode", () => {
  it("sinh mã đủ độ dài và chỉ gồm ký tự cho phép", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateCode();
      expect(code).toHaveLength(CODE_LENGTH);
      expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
    }
  });
  it("không bao giờ chứa ký tự dễ nhầm I, L, O, 0, 1", () => {
    for (const bad of ["I", "L", "O", "0", "1"]) {
      expect(CODE_ALPHABET.includes(bad)).toBe(false);
    }
  });
  it("dùng đúng bộ chọn số được truyền vào (kiểm thử được)", () => {
    expect(generateCode(4, () => 0)).toBe(CODE_ALPHABET[0].repeat(4));
    const last = CODE_ALPHABET.length - 1;
    expect(generateCode(3, () => last)).toBe(CODE_ALPHABET[last].repeat(3));
  });
  it("hai mã liên tiếp gần như không trùng", () => {
    const set = new Set(Array.from({ length: 500 }, () => generateCode()));
    expect(set.size).toBeGreaterThan(495);
  });
});

describe("normalizeCode và isValidCodeFormat", () => {
  it("bỏ khoảng trắng và đổi chữ hoa", () => {
    expect(normalizeCode("  ab c2 d3 ")).toBe("ABC2D3");
  });
  it("nhận mã đúng định dạng, từ chối mã sai", () => {
    expect(isValidCodeFormat("ABC234")).toBe(true);
    expect(isValidCodeFormat("ABC23")).toBe(false);
    expect(isValidCodeFormat("ABC23O")).toBe(false);
    expect(isValidCodeFormat("abc234")).toBe(false);
  });
});
