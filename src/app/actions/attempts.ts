"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/dal";
import { recordTabLeave, saveAnswer, startAttempt, submitAttempt, type SaveResult } from "@/lib/attempts";

export type StartFormState = { message?: string } | undefined;

/** Trả về id học sinh nếu đang đăng nhập đúng vai trò học sinh. */
async function currentStudentId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user && user.role === "STUDENT" ? user.id : null;
}

/** Bấm "Bắt đầu làm bài": mở lượt mới hoặc làm tiếp lượt dở rồi chuyển sang trang làm bài. */
export async function startAttemptAction(assignmentId: string, _state: StartFormState): Promise<StartFormState> {
  void _state;
  const studentId = await currentStudentId();
  if (!studentId) redirect("/login");

  const result = await startAttempt(studentId, assignmentId);
  if (!result.ok) return { message: result.message };
  redirect(`/student/attempt/${result.attemptId}`);
}

export type SaveAnswerResult = SaveResult | { ok: false; reason: "UNAUTHENTICATED" };

/** Lưu đáp án một câu. Trả về kết quả thay vì ném lỗi để trình duyệt tự xử lý (thử lại, báo hết giờ...). */
export async function saveAnswerAction(attemptId: string, questionId: string, payload: unknown): Promise<SaveAnswerResult> {
  const studentId = await currentStudentId();
  if (!studentId) return { ok: false, reason: "UNAUTHENTICATED" };
  if (typeof attemptId !== "string" || typeof questionId !== "string") return { ok: false, reason: "INVALID" };
  return saveAnswer(studentId, attemptId, questionId, payload);
}

export async function submitAttemptAction(attemptId: string) {
  const studentId = await currentStudentId();
  if (!studentId) redirect("/login");

  const result = await submitAttempt(studentId, attemptId);
  if (!result.ok) redirect("/student/classes");
  redirect(`/student/attempt/${attemptId}/result`);
}

export async function recordTabLeaveAction(attemptId: string): Promise<void> {
  const studentId = await currentStudentId();
  if (!studentId || typeof attemptId !== "string") return;
  await recordTabLeave(studentId, attemptId);
}
