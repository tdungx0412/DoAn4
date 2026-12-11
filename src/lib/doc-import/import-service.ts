import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { ExamSchema } from "@/lib/assignment-schemas";
import { distributeEvenly } from "@/lib/exam-scoring";
import { MAX_IMPORT_ROWS, parseImportRows } from "@/lib/question-import";
import { recognizeQuestions } from "./recognize";
import { docDuplicateKey, escapeDollar, itemsToRows, type ConfirmItem } from "./to-rows";
import type { DocParagraph, Letter, ParsedDocQuestion } from "./types";

// Lõi máy chủ của việc nhập câu hỏi từ Word/PDF: bước xem trước (không lưu gì) và bước xác nhận (lưu trong một giao dịch).
// Hàm nhận ownerId: người gọi (Server Action) tự kiểm tra phiên đăng nhập và vai trò giáo viên.

export type DocPreview = { fileName: string; questions: ParsedDocQuestion[]; warnings: string[] };

type OptionRow = { label: string; content: string };
const optionRecord = (options: readonly OptionRow[]): Record<Letter, string> => {
  const rec = { A: "", B: "", C: "", D: "" };
  for (const o of options) if (o.label in rec) rec[o.label as Letter] = o.content;
  return rec;
};

/** Khóa trùng của câu đọc được, tính trên chữ đã đổi "$" giống như lúc lưu. */
const keyOf = (content: string, options: Record<Letter, string>) =>
  docDuplicateKey(escapeDollar(content), {
    A: escapeDollar(options.A),
    B: escapeDollar(options.B),
    C: escapeDollar(options.C),
    D: escapeDollar(options.D),
  });

type BankEntry = { id: string; answer: Letter | null };

/** Câu chọn 1 đáp án đã có của giáo viên ở môn này: khóa (nội dung + phương án) → câu cũ nhất và đáp án của nó. */
async function bankIndex(ownerId: string, subjectId: string): Promise<Map<string, BankEntry>> {
  const existing = await db.question.findMany({
    where: { authorId: ownerId, subjectId, deletedAt: null, type: "SINGLE_CHOICE" },
    select: { id: true, content: true, options: { select: { label: true, content: true, isCorrect: true } } },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, BankEntry>();
  for (const q of existing) {
    const k = docDuplicateKey(q.content, optionRecord(q.options));
    const correct = q.options.find((o) => o.isCorrect)?.label;
    if (!map.has(k)) map.set(k, { id: q.id, answer: correct && "ABCD".includes(correct) ? (correct as Letter) : null });
  }
  return map;
}

/** Nhận diện câu hỏi và đánh dấu câu trùng (với ngân hàng của giáo viên ở môn này, và trùng nhau trong file). */
export async function buildDocPreview(ownerId: string, subjectId: string, fileName: string, paras: DocParagraph[]): Promise<DocPreview> {
  const { questions, warnings } = recognizeQuestions(paras);
  const bank = await bankIndex(ownerId, subjectId);
  const seen = new Set<string>();
  for (const q of questions) {
    if (!q.options) continue;
    const k = keyOf(q.content, q.options);
    const inBank = bank.get(k);
    if (inBank) {
      q.flags.push("duplicate_bank");
      q.bankAnswer = inBank.answer;
    }
    if (seen.has(k)) q.flags.push("duplicate_file");
    seen.add(k);
  }
  return { fileName, questions, warnings };
}

export type ConfirmInput = { subjectId: string; fileName: string; createExam: boolean; examTitle: string; items: ConfirmItem[] };
export type ConfirmResult =
  | { ok: true; created: number; reused: number; examId: string | null; examTitle: string | null }
  | { ok: false; message: string; errors?: { number: number; messages: string[] }[] };

const letter = z.enum(["A", "B", "C", "D"]);
const text = (max: number) => z.string().max(max);
const ConfirmSchema = z.object({
  subjectId: z.string().min(1).max(40),
  fileName: z.string().max(300),
  createExam: z.boolean(),
  examTitle: z.string().max(300),
  items: z
    .array(
      z.object({
        number: z.number().int().min(0).max(100_000),
        content: text(20_000),
        options: z.object({ A: text(5_000), B: text(5_000), C: text(5_000), D: text(5_000) }),
        answer: letter,
      }),
    )
    .min(1, { error: "Chưa chọn câu nào để nhập." })
    .max(MAX_IMPORT_ROWS, { error: `Tối đa ${MAX_IMPORT_ROWS} câu mỗi lần.` }),
});

const MAX_ERRORS_SHOWN = 100;

/**
 * Lưu các câu giáo viên đã chọn. Không tin dữ liệu từ trình duyệt: chạy lại đúng bộ kiểm tra của luồng Excel.
 * TẤT CẢ HOẶC KHÔNG. Câu đã có trong ngân hàng (cùng môn, nội dung và phương án) không tạo lại mà dùng lại câu cũ (cả trong đề tạo kèm).
 */
export async function confirmDocImport(ownerId: string, input: ConfirmInput): Promise<ConfirmResult> {
  const parsedInput = ConfirmSchema.safeParse(input);
  if (!parsedInput.success) {
    // Chỉ số lượng câu có thông báo riêng; mọi lỗi khác là dữ liệu bị sửa ngoài giao diện.
    const issue = parsedInput.error.issues[0];
    const aboutCount = issue?.path.length === 1 && issue.path[0] === "items";
    if (aboutCount) return { ok: false, message: issue.message };
    // Lỗi ở một câu cụ thể (ví dụ chữ quá dài): báo số câu để giáo viên biết bỏ chọn câu nào.
    const index = issue?.path[0] === "items" ? issue.path[1] : undefined;
    const raw = typeof index === "number" && Array.isArray(input?.items) ? (input.items[index] as { number?: unknown } | undefined) : undefined;
    if (raw && typeof raw.number === "number") {
      return {
        ok: false,
        message: "Có câu chưa hợp lệ, chưa lưu câu nào.",
        errors: [{ number: raw.number, messages: ["Câu này quá dài hoặc dữ liệu không hợp lệ. Hãy bỏ chọn câu này hoặc sửa trong file."] }],
      };
    }
    return { ok: false, message: "Dữ liệu gửi lên không hợp lệ. Hãy đọc lại file." };
  }
  const { subjectId, createExam, items } = parsedInput.data;

  let examTitle: string | null = null;
  if (createExam) {
    const t = ExamSchema.shape.title.safeParse(parsedInput.data.examTitle);
    if (!t.success) return { ok: false, message: t.error.issues[0]?.message ?? "Tên đề không hợp lệ." };
    examTitle = t.data;
  }
  if ((await db.subject.count({ where: { id: subjectId } })) === 0) return { ok: false, message: "Hãy chọn môn cho các câu hỏi sắp nhập." };

  const parsed = parseImportRows(itemsToRows(items), subjectId, { detectDuplicates: false });
  if (!parsed.ok) return { ok: false, message: parsed.fatal };
  // Dòng r của bảng dựng ra (tiêu đề là dòng 1) là câu items[r - 2].
  const numberOfRow = (r: number) => items[r - 2]?.number ?? r;
  const errors = parsed.errors.map((e) => ({ number: numberOfRow(e.row), messages: e.messages }));
  const keys = parsed.valid.map(({ data }) => docDuplicateKey(data.content, optionRecord(data.options)));
  const firstOf = new Map<string, number>();
  keys.forEach((k, i) => {
    const first = firstOf.get(k);
    const number = numberOfRow(parsed.valid[i].row);
    if (first === undefined) firstOf.set(k, number);
    else errors.push({ number, messages: [`Trùng với câu ${first} (cùng nội dung và phương án).`] });
  });
  // Câu đã có trong ngân hàng được dùng lại nguyên vẹn: đáp án gửi lên phải trùng đáp án đã lưu,
  // nếu không giáo viên tưởng đã sửa đáp án mà đề tạo kèm vẫn dùng đáp án cũ.
  const bank = await bankIndex(ownerId, subjectId);
  parsed.valid.forEach((v, i) => {
    const inBank = bank.get(keys[i]);
    const sent = v.data.options.find((o) => o.isCorrect)?.label;
    if (inBank && inBank.answer !== sent) {
      errors.push({
        number: numberOfRow(v.row),
        messages: [
          `Câu này đã có trong ngân hàng với đáp án ${inBank.answer ?? "?"}, khác đáp án ${sent} đang chọn. Muốn đổi đáp án, hãy sửa câu trong ngân hàng câu hỏi.`,
        ],
      });
    }
  });
  if (errors.length > 0) {
    errors.sort((a, b) => a.number - b.number);
    return { ok: false, message: `Có ${errors.length} câu chưa hợp lệ, chưa lưu câu nào.`, errors: errors.slice(0, MAX_ERRORS_SHOWN) };
  }

  const points = createExam ? distributeEvenly(parsed.valid.length, 10) : [];

  const result = await db.$transaction(
    async (tx) => {
      const ids: string[] = [];
      let created = 0;
      for (const [i, { data: q }] of parsed.valid.entries()) {
        const existing = bank.get(keys[i]);
        if (existing) {
          ids.push(existing.id);
          continue;
        }
        const row = await tx.question.create({
          data: {
            authorId: ownerId,
            subjectId,
            type: q.type,
            content: q.content,
            explanation: q.explanation ?? null,
            topic: q.topic ?? null,
            level: q.level,
            correctText: null,
            options: { create: q.options },
          },
          select: { id: true },
        });
        ids.push(row.id);
        created++;
      }
      let examId: string | null = null;
      if (createExam && examTitle) {
        const exam = await tx.exam.create({
          data: {
            ownerId,
            subjectId,
            title: examTitle,
            questions: { create: ids.map((questionId, i) => ({ questionId, position: i + 1, points: points[i] })) },
          },
          select: { id: true },
        });
        examId = exam.id;
      }
      return { created, reused: ids.length - created, examId };
    },
    { maxWait: 15_000, timeout: 60_000 },
  );

  return { ok: true, ...result, examTitle };
}
