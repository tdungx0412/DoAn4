"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dal";
import { extendAttemptDeadline, setStudentGrant, voidAttempt } from "@/lib/attempt-admin";
import { parseDeadlineExtension, parseGrantForm, parseVoidReason } from "@/lib/attempt-grant";
import { formatVn } from "@/lib/datetime";

export type AdminState = { ok?: string; error?: string } | undefined;

function refresh(assignmentId: string, attemptId?: string) {
  revalidatePath(`/teacher/assignments/${assignmentId}/results`);
  if (attemptId) revalidatePath(`/teacher/assignments/${assignmentId}/attempts/${attemptId}`);
  revalidatePath("/student", "layout");
}

/** Cấp thêm lượt / giờ đóng riêng cho một học sinh (đặt giá trị, không cộng dồn). */
export async function grantAttempts(assignmentId: string, _state: AdminState, formData: FormData): Promise<AdminState> {
  const user = await requireRole("TEACHER");
  const parsed = parseGrantForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const result = await setStudentGrant(user.id, assignmentId, parsed.data);
  if (result === "not_found") return { error: "Không tìm thấy bài giao." };
  if (result === "student_not_found") return { error: "Học sinh này không thuộc bài giao." };
  refresh(assignmentId);
  return { ok: result === "cleared" ? "Đã bỏ phần cấp thêm." : "Đã lưu." };
}

/** Cộng thêm phút cho lượt đang làm. */
export async function extendAttempt(assignmentId: string, attemptId: string, _state: AdminState, formData: FormData): Promise<AdminState> {
  const user = await requireRole("TEACHER");
  const parsed = parseDeadlineExtension(formData.get("minutes"));
  if (!parsed.ok) return { error: parsed.error };

  const result = await extendAttemptDeadline(user.id, assignmentId, attemptId, parsed.minutes);
  if (result.kind === "not_found") return { error: "Không tìm thấy lượt làm." };
  if (result.kind === "not_in_progress") return { error: "Lượt này không còn đang làm (đã nộp, đã hủy hoặc đã hết giờ) nên không gia hạn được." };
  refresh(assignmentId, attemptId);
  return { ok: `Hạn nộp mới: ${formatVn(result.deadlineAt)}.` };
}

/** Hủy một lượt làm (bắt buộc có lý do). */
export async function voidAttemptAction(assignmentId: string, attemptId: string, _state: AdminState, formData: FormData): Promise<AdminState> {
  const user = await requireRole("TEACHER");
  const parsed = parseVoidReason(formData.get("reason"));
  if (!parsed.ok) return { error: parsed.error };

  const result = await voidAttempt(user.id, assignmentId, attemptId, parsed.reason);
  if (result === "not_found") return { error: "Không tìm thấy lượt làm." };
  refresh(assignmentId, attemptId);
  return result === "already_voided" ? { error: "Lượt này đã bị hủy từ trước." } : { ok: "Đã hủy lượt làm." };
}
