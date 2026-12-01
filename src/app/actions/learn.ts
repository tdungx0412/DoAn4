"use server";

import { requireRole } from "@/lib/dal";
import { answerPracticeQuestion, resetLearnProgress, type AnswerOutcome } from "@/lib/learn";

// Gọi từ mã trình duyệt (PracticeLearner): luôn TRẢ VỀ kết quả, không dùng redirect() (redirect làm lời gọi bị coi là lỗi).

export async function answerPracticeQuestionAction(assignmentId: string, questionId: string, raw: unknown): Promise<AnswerOutcome> {
  const user = await requireRole("STUDENT");
  if (typeof assignmentId !== "string" || typeof questionId !== "string") return { ok: false, message: "Câu trả lời không hợp lệ." };
  return answerPracticeQuestion(user.id, assignmentId, questionId, raw);
}

export async function resetLearnProgressAction(assignmentId: string): Promise<{ ok: boolean }> {
  const user = await requireRole("STUDENT");
  if (typeof assignmentId !== "string") return { ok: false };
  await resetLearnProgress(user.id, assignmentId);
  return { ok: true };
}
