// Đọc đáp án ghi bằng chữ: dòng "Đáp án: B" trong câu và bảng đáp án cuối đề (hàm thuần).
import type { DocParagraph, Letter } from "./types";

const INLINE_RE = /^(?:đáp\s*án|đa)(?:\s+đúng)?(?:\s+là)?\s*[:：]?\s*([A-D])\s*[.)]?\s*$/iu;

/** "Đáp án: B", "ĐA: b", "Đáp án đúng là C" → chữ cái; dòng khác → null. */
export function parseInlineAnswer(text: string): Letter | null {
  const m = text.trim().match(INLINE_RE);
  return m ? (m[1].toUpperCase() as Letter) : null;
}

const KEY_HEADING_RE = /^(?:bảng\s+)?đáp\s*án(?:\s+(?:tham\s+khảo|trắc\s+nghiệm|chi\s+tiết))?\s*[:.]?\s*$/iu;
/** "Câu 1: A" đứng riêng một dòng: là bảng đáp án, không phải câu hỏi (câu hỏi không chỉ có một chữ cái). */
const KEY_LINE_RE = /^câu\s*\d{1,3}\s*[:.)\-]?\s*[A-D]\s*\.?$/iu;
// Số đứng riêng (không dính chữ/số đằng trước), rồi tùy chọn dấu, rồi chữ cái A–D đứng riêng.
const PAIR_RE = /(?<![\p{L}\d])(?:câu\s*)?(\d{1,3})\s*[.\-:)]?\s*([A-Da-d])(?![\p{L}\d])/giu;
const NUMBER_RE = /(?<![\p{L}\d])(\d{1,3})(?!\d)/gu;
const LETTER_RE = /(?<![\p{L}\d])([A-Da-d])(?![\p{L}\d])/gu;

/** Dòng mở đầu bảng đáp án: tiêu đề "ĐÁP ÁN"/"Bảng đáp án", dòng "Câu 1: A", hoặc dòng có từ 3 cặp số–chữ. */
export function isAnswerKeyStart(text: string): boolean {
  const t = text.trim();
  if (KEY_HEADING_RE.test(t) || KEY_LINE_RE.test(t)) return true;
  // Dòng mở đầu bằng chữ cái phương án ("A. 1  B. 2  C. 4  D. 9") là các phương án, không phải bảng đáp án.
  if (/^[A-D](?:[.):]|\s)/u.test(t)) return false;
  return [...t.matchAll(PAIR_RE)].length >= 3;
}

/**
 * Đọc bảng đáp án (các đoạn sau tiêu đề). Nhận "1.B 2-C 3D", bảng dọc (ô số rồi ô chữ),
 * bảng ngang (hàng số rồi hàng chữ, khi không ghép được cặp liền nhau).
 */
export function parseAnswerKey(paras: readonly DocParagraph[]): Map<number, Letter> {
  const joined = paras.map((p) => p.text).join(" \n ");
  const pairs = [...joined.matchAll(PAIR_RE)];
  const numbers = [...joined.matchAll(NUMBER_RE)].map((m) => Number(m[1]));
  const letters = [...joined.matchAll(LETTER_RE)].map((m) => m[1].toUpperCase() as Letter);
  const key = new Map<number, Letter>();
  if (pairs.length < numbers.length && numbers.length === letters.length) {
    // Bảng ngang: số thứ i ứng với chữ thứ i.
    numbers.forEach((n, i) => key.set(n, letters[i]));
    return key;
  }
  for (const m of pairs) key.set(Number(m[1]), m[2].toUpperCase() as Letter);
  return key;
}
