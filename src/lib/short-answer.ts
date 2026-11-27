/**
 * Chuẩn hóa đáp án trả lời ngắn: bỏ khoảng trắng, đổi dấu phẩy thập phân thành dấu chấm.
 * "  -1,50 " -> "-1.50"
 */
export function normalizeShortAnswer(input: string): string {
  return input.replace(/\s+/g, "").replace(/,/g, ".");
}

const NUMBER_PATTERN = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

/** Đáp án trả lời ngắn của đề THPT là một số. */
export function isNumericAnswer(input: string): boolean {
  return NUMBER_PATTERN.test(normalizeShortAnswer(input));
}

/**
 * So khớp đáp án của học sinh với đáp án đúng.
 * Hai số bằng nhau về giá trị thì đúng ("1.5" = "1,50" = "+1.5").
 * Nếu đáp án đúng không phải số thì so sánh chuỗi đã chuẩn hóa.
 */
export function isShortAnswerCorrect(given: string, correct: string): boolean {
  const g = normalizeShortAnswer(given);
  const c = normalizeShortAnswer(correct);
  if (g === "" || c === "") return false;
  if (NUMBER_PATTERN.test(g) && NUMBER_PATTERN.test(c)) {
    return Number(g) === Number(c);
  }
  return g.toLowerCase() === c.toLowerCase();
}
