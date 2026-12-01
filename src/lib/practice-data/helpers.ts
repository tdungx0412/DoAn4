import type { PracticeQuestion } from "./types";

const LEVELS = { NB: "NHAN_BIET", TH: "THONG_HIEU", VD: "VAN_DUNG", VDC: "VAN_DUNG_CAO" } as const;

/** Viết gọn một câu: q("NB", "Nội dung", ["A", "B", "C", "D"], chỉ số đáp án đúng, "Lời giải"). */
export function q(
  level: keyof typeof LEVELS,
  content: string,
  options: [string, string, string, string],
  correct: 0 | 1 | 2 | 3,
  explanation: string,
): PracticeQuestion {
  return { level: LEVELS[level], content, options, correct, explanation };
}
