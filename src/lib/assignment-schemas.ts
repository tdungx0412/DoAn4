import * as z from "zod";
import { parseVnDateTime } from "@/lib/datetime";
import { MAX_ATTEMPTS, MAX_DURATION_MIN, MIN_DURATION_MIN, SHOW_ANSWERS, type ShowAnswersMode } from "@/lib/assignment-labels";

export * from "@/lib/assignment-labels";

export type AssignmentInput = {
  examId: string;
  /** undefined = mở cho mọi người có mã. */
  classId?: string;
  openAt?: Date;
  closeAt?: Date;
  durationMin: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showAnswers: ShowAnswersMode;
  /** Học sinh đã nộp bài thấy bảng xếp hạng (top 10 + hạng của mình). */
  showLeaderboard: boolean;
};

export type AssignmentErrors = Record<string, string[]>;
export type AssignmentParseResult =
  | { ok: true; data: AssignmentInput }
  | { ok: false; errors: AssignmentErrors };

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

function addError(errors: AssignmentErrors, key: string, message: string) {
  (errors[key] ??= []).push(message);
}

function readInt(fd: FormData, key: string, min: number, max: number, label: string, errors: AssignmentErrors) {
  const raw = str(fd, key);
  if (!/^\d+$/.test(raw)) {
    addError(errors, key, `${label} phải là số nguyên.`);
    return 0;
  }
  const n = Number(raw);
  if (n < min || n > max) addError(errors, key, `${label} từ ${min} đến ${max}.`);
  return n;
}

/** Đọc và kiểm tra form giao bài. `now` truyền vào để kiểm thử được. */
export function parseAssignmentForm(fd: FormData, now: Date = new Date()): AssignmentParseResult {
  const errors: AssignmentErrors = {};

  const examId = str(fd, "examId");
  if (!examId) addError(errors, "examId", "Hãy chọn đề thi.");

  const classRaw = str(fd, "classId");
  const classId = classRaw === "" || classRaw === "open" ? undefined : classRaw;

  const readDate = (key: string, label: string): Date | undefined => {
    const raw = str(fd, key);
    if (raw === "") return undefined;
    const date = parseVnDateTime(raw);
    if (!date) addError(errors, key, `${label} không hợp lệ.`);
    return date ?? undefined;
  };
  const openAt = readDate("openAt", "Giờ mở");
  const closeAt = readDate("closeAt", "Giờ đóng");

  if (openAt && closeAt && closeAt <= openAt) addError(errors, "closeAt", "Giờ đóng phải sau giờ mở.");
  if (closeAt && closeAt <= now) addError(errors, "closeAt", "Giờ đóng phải ở tương lai.");

  const durationMin = readInt(fd, "durationMin", MIN_DURATION_MIN, MAX_DURATION_MIN, "Thời gian làm bài (phút)", errors);
  const maxAttempts = readInt(fd, "maxAttempts", 1, MAX_ATTEMPTS, "Số lần làm tối đa", errors);

  const showAnswers = str(fd, "showAnswers");
  if (!(SHOW_ANSWERS as readonly string[]).includes(showAnswers)) {
    addError(errors, "showAnswers", "Hãy chọn chế độ hiện đáp án.");
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      examId,
      classId,
      openAt,
      closeAt,
      durationMin,
      maxAttempts,
      shuffleQuestions: fd.get("shuffleQuestions") === "on",
      shuffleOptions: fd.get("shuffleOptions") === "on",
      showAnswers: showAnswers as ShowAnswersMode,
      showLeaderboard: fd.get("showLeaderboard") === "on",
    },
  };
}

export type AssignmentEditInput = {
  /** null = bỏ giới hạn giờ mở. */
  openAt: Date | null;
  /** null = không tự đóng. */
  closeAt: Date | null;
  maxAttempts: number;
};
export type AssignmentEditResult = { ok: true; data: AssignmentEditInput } | { ok: false; errors: AssignmentErrors };

/**
 * Sửa bài đã giao: CHỈ giờ mở, giờ đóng và số lần làm tối đa. Đề, lớp, thời gian làm bài, xáo trộn, chế độ hiện đáp án
 * không đổi được (đổi sẽ làm lệch các lượt đang làm hoặc đã chấm), nên hàm này không đọc các trường đó từ form.
 * Giờ đóng chỉ bắt buộc ở tương lai khi giáo viên ĐỔI nó: bài đã đóng vẫn sửa được số lần làm mà không đụng tới giờ đóng.
 */
export function parseAssignmentEditForm(fd: FormData, current: { closeAt: Date | null }, now: Date = new Date()): AssignmentEditResult {
  const errors: AssignmentErrors = {};

  const readDate = (key: string, label: string): Date | null => {
    const raw = str(fd, key);
    if (raw === "") return null;
    const date = parseVnDateTime(raw);
    if (!date) addError(errors, key, `${label} không hợp lệ.`);
    return date;
  };
  const openAt = readDate("openAt", "Giờ mở");
  const closeAt = readDate("closeAt", "Giờ đóng");

  if (openAt && closeAt && closeAt <= openAt) addError(errors, "closeAt", "Giờ đóng phải sau giờ mở.");
  // Giữ nguyên giờ đóng cũ (so theo phút, đúng độ chính xác của ô nhập) thì không kiểm tra "tương lai".
  const unchanged = closeAt !== null && current.closeAt !== null && Math.floor(closeAt.getTime() / 60_000) === Math.floor(current.closeAt.getTime() / 60_000);
  if (closeAt && !unchanged && closeAt <= now) addError(errors, "closeAt", "Giờ đóng phải ở tương lai.");

  const maxAttempts = readInt(fd, "maxAttempts", 1, MAX_ATTEMPTS, "Số lần làm tối đa", errors);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { openAt, closeAt, maxAttempts } };
}

export const ExamSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, { error: "Tên đề phải có ít nhất 2 ký tự." })
    .max(150, { error: "Tên đề tối đa 150 ký tự." }),
  description: z.preprocess(
    (v) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v),
    z.string().trim().max(2000, { error: "Mô tả tối đa 2000 ký tự." }).optional(),
  ),
});

export const CreateExamSchema = ExamSchema.extend({
  subjectId: z.string({ error: "Hãy chọn môn." }).trim().min(1, { error: "Hãy chọn môn." }).max(40),
});
