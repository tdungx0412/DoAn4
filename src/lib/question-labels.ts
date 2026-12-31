// Hằng số và nhãn của câu hỏi. Tách khỏi question-schemas.ts (có Zod) để component ở trình duyệt import mà không kéo Zod theo.

export const QUESTION_TYPES = ["SINGLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"] as const;
export const QUESTION_LEVELS = ["NHAN_BIET", "THONG_HIEU", "VAN_DUNG", "VAN_DUNG_CAO"] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];
export type QuestionLevel = (typeof QUESTION_LEVELS)[number];

export const TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Chọn 1 đáp án",
  TRUE_FALSE: "Đúng/Sai (4 ý)",
  SHORT_ANSWER: "Trả lời ngắn",
};

export const LEVEL_LABEL: Record<QuestionLevel, string> = {
  NHAN_BIET: "Nhận biết",
  THONG_HIEU: "Thông hiểu",
  VAN_DUNG: "Vận dụng",
  VAN_DUNG_CAO: "Vận dụng cao",
};

export const SINGLE_LABELS = ["A", "B", "C", "D"] as const;
export const TF_LABELS = ["a", "b", "c", "d"] as const;
