export type QuestionForValidation = {
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  options: { id: string }[];
};

export type ParsedAnswer =
  | { ok: true; selected: string | Record<string, boolean> | null; textAnswer: string | null }
  | { ok: false };

export const MAX_SHORT_ANSWER_LENGTH = 20;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Kiểm tra đáp án trình duyệt gửi lên theo đúng dạng của câu hỏi.
 * Không tin dữ liệu từ trình duyệt: id đáp án phải thuộc đúng câu, giá trị phải đúng kiểu.
 * Gửi null (hoặc rỗng) nghĩa là xóa đáp án đã chọn.
 */
export function parseAnswerInput(q: QuestionForValidation, raw: unknown): ParsedAnswer {
  const clear: ParsedAnswer = { ok: true, selected: null, textAnswer: null };
  if (raw === null || raw === undefined) return clear;

  if (q.type === "SINGLE_CHOICE") {
    if (typeof raw !== "string") return { ok: false };
    if (raw === "") return clear;
    return q.options.some((o) => o.id === raw) ? { ok: true, selected: raw, textAnswer: null } : { ok: false };
  }

  if (q.type === "TRUE_FALSE") {
    if (!isPlainObject(raw)) return { ok: false };
    const valid = new Set(q.options.map((o) => o.id));
    const selected: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(raw)) {
      if (!valid.has(key) || typeof value !== "boolean") return { ok: false };
      selected[key] = value;
    }
    return Object.keys(selected).length === 0 ? clear : { ok: true, selected, textAnswer: null };
  }

  // SHORT_ANSWER
  if (typeof raw !== "string") return { ok: false };
  const text = raw.trim();
  if (text === "") return clear;
  if (text.length > MAX_SHORT_ANSWER_LENGTH) return { ok: false };
  return { ok: true, selected: null, textAnswer: text };
}

/** Câu đã có đáp án chưa (cho bảng điều hướng câu hỏi). */
export function isAnswered(
  type: QuestionForValidation["type"],
  selected: unknown,
  textAnswer: string | null,
): boolean {
  if (type === "SINGLE_CHOICE") return typeof selected === "string" && selected !== "";
  if (type === "TRUE_FALSE") {
    return isPlainObject(selected) && Object.values(selected).some((v) => typeof v === "boolean");
  }
  return (textAnswer ?? "").trim() !== "";
}
