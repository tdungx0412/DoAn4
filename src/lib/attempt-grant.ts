import { z } from "zod";
import { parseVnDateTime } from "@/lib/datetime";

// Giáo viên cấp thêm lượt / giờ đóng riêng cho MỘT học sinh, cộng phút cho lượt đang làm, hủy một lượt.
// Hàm thuần, không đụng CSDL (phần ghi nằm ở attempt-admin.ts).

export const MAX_EXTRA_ATTEMPTS = 10;
export const MAX_EXTENSION_MIN = 120;
export const MAX_VOID_REASON = 200;

export type GrantLike = { extraAttempts: number; closeAt: Date | null };

/**
 * Điều kiện làm bài THỰC SỰ của một học sinh: số lượt tối đa cộng thêm, và giờ đóng riêng
 * (chỉ có tác dụng khi muộn hơn giờ đóng chung, không bao giờ rút ngắn; bài không có giờ đóng thì giữ nguyên).
 */
export function applyGrant<T extends { maxAttempts: number; closeAt: Date | null }>(assignment: T, grant: GrantLike | null | undefined): T {
  if (!grant) return assignment;
  const closeAt =
    assignment.closeAt && grant.closeAt && grant.closeAt > assignment.closeAt ? grant.closeAt : assignment.closeAt;
  return { ...assignment, maxAttempts: assignment.maxAttempts + grant.extraAttempts, closeAt };
}

const intText = z.string().trim().regex(/^\d+$/);

export type GrantFormResult =
  | { ok: true; data: { studentId: string; extraAttempts: number; closeAt: Date | null } }
  | { ok: false; error: string };

export function parseGrantForm(fd: FormData, now: Date = new Date()): GrantFormResult {
  const studentId = z.string().trim().min(1).safeParse(fd.get("studentId"));
  if (!studentId.success) return { ok: false, error: "Thiếu học sinh." };

  const extra = intText.safeParse(fd.get("extraAttempts"));
  const extraAttempts = extra.success ? Number(extra.data) : NaN;
  if (!extra.success || extraAttempts > MAX_EXTRA_ATTEMPTS) {
    return { ok: false, error: `Số lượt cộng thêm phải là số nguyên từ 0 đến ${MAX_EXTRA_ATTEMPTS}.` };
  }

  const rawClose = typeof fd.get("closeAt") === "string" ? (fd.get("closeAt") as string).trim() : "";
  let closeAt: Date | null = null;
  if (rawClose !== "") {
    closeAt = parseVnDateTime(rawClose);
    if (!closeAt) return { ok: false, error: "Giờ đóng riêng không hợp lệ." };
    if (closeAt <= now) return { ok: false, error: "Giờ đóng riêng phải ở tương lai." };
  }
  return { ok: true, data: { studentId: studentId.data, extraAttempts, closeAt } };
}

export function parseDeadlineExtension(value: unknown): { ok: true; minutes: number } | { ok: false; error: string } {
  const t = intText.safeParse(value);
  const minutes = t.success ? Number(t.data) : NaN;
  if (!t.success || minutes < 1 || minutes > MAX_EXTENSION_MIN) {
    return { ok: false, error: `Số phút cộng thêm phải là số nguyên từ 1 đến ${MAX_EXTENSION_MIN}.` };
  }
  return { ok: true, minutes };
}

export function parseVoidReason(value: unknown): { ok: true; reason: string } | { ok: false; error: string } {
  const t = z.string().trim().min(1).max(MAX_VOID_REASON).safeParse(value);
  if (!t.success) return { ok: false, error: `Cần nhập lý do hủy (tối đa ${MAX_VOID_REASON} ký tự).` };
  return { ok: true, reason: t.data };
}
