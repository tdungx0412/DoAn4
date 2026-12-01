import type { QuestionLevel } from "@/lib/question-schemas";

/** Một câu chọn 1 trong 4 đáp án của kho đề luyện tập. `correct` là chỉ số phương án đúng (0 = A ... 3 = D). */
export type PracticeQuestion = {
  content: string;
  options: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
  level: QuestionLevel;
};

/** Một chủ đề = một đề luyện tập. */
export type PracticeTopic = { topic: string; title: string; questions: PracticeQuestion[] };

/** Một môn: tên phải trùng tên trong bảng Subject (prisma/seed.ts). */
export type PracticeSubject = { subject: string; durationMin: number; topics: [PracticeTopic, PracticeTopic] };
