import * as z from "zod";
import { IMAGE_URL_PATTERN } from "@/lib/image-validate";
import { isNumericAnswer, normalizeShortAnswer } from "@/lib/short-answer";
import { QUESTION_LEVELS, QUESTION_TYPES, SINGLE_LABELS, TF_LABELS, type QuestionLevel, type QuestionType } from "@/lib/question-labels";

export * from "@/lib/question-labels";

export type QuestionInput = {
  subjectId: string;
  type: QuestionType;
  content: string;
  imageUrl?: string;
  explanation?: string;
  topic?: string;
  level: QuestionLevel;
  /** Chỉ dùng cho SHORT_ANSWER (đã chuẩn hóa). */
  correctText?: string;
  /** SINGLE_CHOICE: 4 phương án A-D. TRUE_FALSE: 4 ý a-d. SHORT_ANSWER: rỗng. */
  options: { label: string; content: string; isCorrect: boolean }[];
};

export type QuestionErrors = Record<string, string[]>;
export type QuestionParseResult =
  | { ok: true; data: QuestionInput }
  | { ok: false; errors: QuestionErrors };

// Trường để trống hoặc vắng mặt trong form (null) đều coi là "không có".
const emptyToUndefined = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : v;

const BaseSchema = z.object({
  subjectId: z.string({ error: "Hãy chọn môn." }).trim().min(1, { error: "Hãy chọn môn." }).max(40),
  type: z.enum(QUESTION_TYPES, { error: "Hãy chọn dạng câu hỏi." }),
  content: z
    .string({ error: "Hãy nhập nội dung câu hỏi." })
    .trim()
    .min(1, { error: "Hãy nhập nội dung câu hỏi." })
    .max(5000, { error: "Nội dung tối đa 5000 ký tự." }),
  imageUrl: z.preprocess(
    emptyToUndefined,
    z.string().regex(IMAGE_URL_PATTERN, { error: "Ảnh không hợp lệ." }).optional(),
  ),
  explanation: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(3000, { error: "Giải thích tối đa 3000 ký tự." }).optional(),
  ),
  topic: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100, { error: "Chuyên đề tối đa 100 ký tự." }).optional(),
  ),
  level: z.enum(QUESTION_LEVELS, { error: "Hãy chọn mức độ." }),
});

const text = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

function addError(errors: QuestionErrors, key: string, message: string) {
  (errors[key] ??= []).push(message);
}

function requiredText(fd: FormData, key: string, errors: QuestionErrors, emptyMsg: string): string {
  const value = text(fd, key).trim();
  if (value === "") addError(errors, key, emptyMsg);
  else if (value.length > 1000) addError(errors, key, "Tối đa 1000 ký tự.");
  return value;
}

/** Đọc và kiểm tra form soạn câu hỏi. Chạy ở máy chủ, không tin dữ liệu từ trình duyệt. */
export function parseQuestionForm(fd: FormData): QuestionParseResult {
  const base = BaseSchema.safeParse({
    subjectId: fd.get("subjectId"),
    type: fd.get("type"),
    content: fd.get("content"),
    imageUrl: fd.get("imageUrl"),
    explanation: fd.get("explanation"),
    topic: fd.get("topic"),
    level: fd.get("level"),
  });

  const errors: QuestionErrors = base.success ? {} : { ...z.flattenError(base.error).fieldErrors };
  const type = text(fd, "type") as QuestionType;
  if (!QUESTION_TYPES.includes(type)) {
    // Không biết dạng thì chưa kiểm tra được phần đáp án.
    return { ok: false, errors: { ...errors, type: errors.type ?? ["Hãy chọn dạng câu hỏi."] } };
  }

  let options: QuestionInput["options"] = [];
  let correctText: string | undefined;

  if (type === "SINGLE_CHOICE") {
    const correct = text(fd, "correct");
    if (!(SINGLE_LABELS as readonly string[]).includes(correct)) {
      addError(errors, "correct", "Hãy chọn đáp án đúng.");
    }
    options = SINGLE_LABELS.map((label) => ({
      label,
      content: requiredText(fd, `option_${label}`, errors, `Hãy nhập phương án ${label}.`),
      isCorrect: label === correct,
    }));
  } else if (type === "TRUE_FALSE") {
    options = TF_LABELS.map((label) => {
      const choice = text(fd, `tfCorrect_${label}`);
      if (choice !== "true" && choice !== "false") {
        addError(errors, `tfCorrect_${label}`, `Hãy chọn Đúng hoặc Sai cho ý ${label}.`);
      }
      return {
        label,
        content: requiredText(fd, `tf_${label}`, errors, `Hãy nhập nội dung ý ${label}.`),
        isCorrect: choice === "true",
      };
    });
  } else {
    const raw = text(fd, "correctText");
    if (raw.trim() === "") {
      addError(errors, "correctText", "Hãy nhập đáp án.");
    } else if (!isNumericAnswer(raw)) {
      addError(errors, "correctText", "Đáp án phải là một số (ví dụ 12, -3,5).");
    } else if (normalizeShortAnswer(raw).length > 10) {
      addError(errors, "correctText", "Đáp án tối đa 10 ký tự.");
    } else {
      correctText = normalizeShortAnswer(raw);
    }
  }

  if (!base.success || Object.keys(errors).length > 0) return { ok: false, errors };

  const { subjectId, content, imageUrl, explanation, topic, level } = base.data;
  return {
    ok: true,
    data: { subjectId, type, content, imageUrl, explanation, topic, level, correctText, options },
  };
}
