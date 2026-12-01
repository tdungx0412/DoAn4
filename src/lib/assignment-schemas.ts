import * as z from "zod";
import { parseVnDateTime } from "@/lib/datetime";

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
