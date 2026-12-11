"use server";

import { getCurrentUser } from "@/lib/dal";
import { answerPracticeQuestion, resetLearnProgress, type AnswerOutcome } from "@/lib/learn";

// Gọi từ mã trình duyệt (PracticeLearner): luôn TRẢ VỀ kết quả, không dùng redirect() (redirect làm lời gọi bị coi là lỗi).
// Vì vậy không dùng requireRole (có redirect) mà kiểm phiên như actions/attempts.ts: hết phiên thì báo để trình duyệt tự xử lý.

const SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục luyện.";

/** Id học sinh nếu đang đăng nhập đúng vai trò học sinh, ngược lại null. */
async function currentStudentId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user && user.role === "STUDENT" ? user.id : null;
}

export async function answerPracticeQuestionAction(assignmentId: string, questionId: string, raw: unknown): Promise<AnswerOutcome> {
  const studentId = await currentStudentId();
  if (!studentId) return { ok: false, message: SESSION_EXPIRED, needLogin: true };
  if (typeof assignmentId !== "string" || typeof questionId !== "string") return { ok: false, message: "Câu trả lời không hợp lệ." };
  return answerPracticeQuestion(studentId, assignmentId, questionId, raw);
}

export async function resetLearnProgressAction(assignmentId: string): Promise<{ ok: boolean; needLogin?: boolean }> {
  const studentId = await currentStudentId();
  if (!studentId) return { ok: false, needLogin: true };
  if (typeof assignmentId !== "string") return { ok: false };
  await resetLearnProgress(studentId, assignmentId);
  return { ok: true };
}
