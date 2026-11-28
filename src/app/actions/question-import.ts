"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { duplicateKey, parseImportRows, type ImportRowError } from "@/lib/question-import";
import { readQuestionSheet } from "@/lib/question-import-xlsx";
import { isSafeZip } from "@/lib/zip-safety";

export type ImportState =
  | { ok?: boolean; imported?: number; fatal?: string; errors?: ImportRowError[]; errorCount?: number }
  | undefined;

const MAX_FILE_BYTES = 1024 * 1024; // 1 MB
const MAX_ERRORS_SHOWN = 100;

/**
 * Nhập câu hỏi từ file Excel. TẤT CẢ HOẶC KHÔNG: chỉ lưu khi mọi dòng đều hợp lệ,
 * để giáo viên sửa file rồi tải lại mà không sợ có câu bị lưu dở dang hay bị lặp.
 */
export async function importQuestions(_state: ImportState, formData: FormData): Promise<ImportState> {
  const user = await requireRole("TEACHER");

  const subjectId = typeof formData.get("subjectId") === "string" ? (formData.get("subjectId") as string) : "";
  if (!subjectId || (await db.subject.count({ where: { id: subjectId } })) === 0) {
    return { fatal: "Hãy chọn môn cho các câu hỏi sắp nhập." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { fatal: "Hãy chọn một file Excel (.xlsx)." };
  if (file.size > MAX_FILE_BYTES) return { fatal: "File quá lớn (tối đa 1 MB). Hãy chia thành nhiều file nhỏ hơn." };

  // Không tin tên file hay loại file do trình duyệt báo: kiểm tra nội dung thật, và chặn "bom nén" trước khi giải nén.
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isSafeZip(bytes)) {
    return { fatal: "File không phải Excel .xlsx hợp lệ (hoặc quá lớn khi giải nén). Hãy dùng file mẫu, lưu dưới dạng .xlsx." };
  }

  let rows: string[][];
  try {
    rows = await readQuestionSheet(bytes);
  } catch {
    return { fatal: "Không đọc được file. Hãy lưu lại dưới dạng Excel .xlsx (không phải .xls hay .csv) rồi thử lại." };
  }

  const parsed = parseImportRows(rows, subjectId);
  if (!parsed.ok) return { fatal: parsed.fatal };

  // Câu đã có trong ngân hàng (cùng môn, cùng dạng, cùng nội dung) cũng bị báo: tải lại cùng một file sẽ không tạo câu trùng.
  const existing = await db.question.findMany({
    where: { authorId: user.id, subjectId, deletedAt: null },
    select: { type: true, content: true },
  });
  const have = new Set(existing.map((q) => duplicateKey(q.type, q.content)));

  const errors = [...parsed.errors];
  const toCreate = [];
  for (const q of parsed.valid) {
    if (have.has(duplicateKey(q.data.type, q.data.content))) {
      errors.push({ row: q.row, messages: ["Câu này đã có trong ngân hàng câu hỏi của bạn (cùng môn, dạng và nội dung)."] });
    } else {
      toCreate.push(q);
    }
  }

  if (errors.length > 0) {
    errors.sort((a, b) => a.row - b.row);
    return { errors: errors.slice(0, MAX_ERRORS_SHOWN), errorCount: errors.length };
  }

  await db.$transaction(
    toCreate.map(({ data: q }) =>
      db.question.create({
        data: {
          authorId: user.id,
          subjectId: q.subjectId,
          type: q.type,
          content: q.content,
          explanation: q.explanation ?? null,
          topic: q.topic ?? null,
          level: q.level,
          correctText: q.correctText ?? null,
          options: { create: q.options },
        },
      }),
    ),
  );

  revalidatePath("/teacher/questions");
  return { ok: true, imported: toCreate.length };
}
