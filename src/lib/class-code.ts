import { randomInt } from "node:crypto";

// Bỏ các ký tự dễ nhầm khi đọc hoặc chép tay: I, L, O, 0, 1.
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

/** Sinh mã ngẫu nhiên an toàn (dùng crypto, không dùng Math.random). */
export function generateCode(
  length: number = CODE_LENGTH,
  pick: (max: number) => number = (max) => randomInt(max),
): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[pick(CODE_ALPHABET.length)];
  }
  return code;
}

/** Chuẩn hóa mã người dùng gõ: bỏ khoảng trắng, đổi chữ hoa. */
export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, "").toUpperCase();
}

export function isValidCodeFormat(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false;
  return [...code].every((ch) => CODE_ALPHABET.includes(ch));
}
