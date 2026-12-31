// Hằng số và nhãn của bài giao. Tách khỏi assignment-schemas.ts (có Zod) để component ở trình duyệt import mà không kéo Zod theo.

export const SHOW_ANSWERS = ["AFTER_SUBMIT", "AFTER_CLOSE", "NEVER"] as const;
export type ShowAnswersMode = (typeof SHOW_ANSWERS)[number];

export const SHOW_ANSWERS_LABEL: Record<ShowAnswersMode, string> = {
  AFTER_SUBMIT: "Ngay sau khi học sinh nộp bài",
  AFTER_CLOSE: "Sau khi đóng bài giao",
  NEVER: "Không hiện đáp án",
};

export const MIN_DURATION_MIN = 5;
export const MAX_DURATION_MIN = 300;
export const MAX_ATTEMPTS = 20;
