// Kiểu dữ liệu chung cho việc nhập câu hỏi từ file Word / PDF.

/** Định dạng của một đoạn chữ (run). Giá trị "không có" (màu đen/auto, nền trắng, highlight none) đều là null/false. */
export type RunMarks = { bold: boolean; underline: boolean; color: string | null; highlight: string | null; shading: string | null };
export type DocRun = { text: string; marks: RunMarks };
/** Một đoạn (dòng) của tài liệu. PDF: một run, không định dạng. */
export type DocParagraph = { text: string; runs: DocRun[]; hasMath: boolean; hasImage: boolean };

export type Letter = "A" | "B" | "C" | "D";
export const LETTERS: readonly Letter[] = ["A", "B", "C", "D"];

/**
 * Cờ của một câu đọc được (spec §4.3):
 *  - đỏ: phải chọn đáp án hoặc bỏ tích; chặn: không nhập được; vàng: chỉ để giáo viên để ý; trùng: tự bỏ tích.
 */
export type DocFlag =
  | "no_answer"
  | "answer_conflict"
  | "missing_options"
  | "unsupported_type"
  | "too_long"
  | "layout_fixed"
  | "has_math"
  | "has_image"
  | "has_dollar"
  | "duplicate_bank"
  | "duplicate_file";

export type ParsedDocQuestion = {
  /** Số câu ghi trong file ("Câu 12" → 12). */
  number: number;
  content: string;
  /** null khi không đọc được đủ 4 phương án hoặc dạng chưa hỗ trợ. */
  options: Record<Letter, string> | null;
  answer: Letter | null;
  flags: DocFlag[];
  /** Chỉ có khi câu đã có trong ngân hàng (cờ duplicate_bank): đáp án của câu đã lưu, câu đó được dùng lại nguyên vẹn. */
  bankAnswer?: Letter | null;
};

export type FlagLevel = "red" | "block" | "yellow" | "duplicate";

const LEVEL: Record<DocFlag, FlagLevel> = {
  no_answer: "red",
  answer_conflict: "red",
  missing_options: "block",
  unsupported_type: "block",
  too_long: "block",
  layout_fixed: "yellow",
  has_math: "yellow",
  has_image: "yellow",
  has_dollar: "yellow",
  duplicate_bank: "duplicate",
  duplicate_file: "duplicate",
};

export function flagLevel(f: DocFlag): FlagLevel {
  return LEVEL[f];
}
