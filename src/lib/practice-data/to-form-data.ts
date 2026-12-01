import { SINGLE_LABELS } from "@/lib/question-schemas";
import type { PracticeQuestion } from "./types";

/**
 * Đưa một câu của kho đề về đúng dạng form soạn câu hỏi, để test kiểm nội dung bằng CHÍNH luật
 * `parseQuestionForm` mà giáo viên gặp trên giao diện (cùng tên trường với question-import.ts).
 */
export function practiceQuestionToFormData(q: PracticeQuestion, subjectId: string, topic: string): FormData {
  const fd = new FormData();
  fd.set("subjectId", subjectId);
  fd.set("type", "SINGLE_CHOICE");
  fd.set("content", q.content);
  fd.set("level", q.level);
  fd.set("topic", topic);
  fd.set("explanation", q.explanation);
  SINGLE_LABELS.forEach((label, i) => fd.set(`option_${label}`, q.options[i]));
  fd.set("correct", SINGLE_LABELS[q.correct]);
  return fd;
}
