"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/dal";
import { detectFileKind } from "@/lib/doc-import/detect";
import { readDocxParagraphs } from "@/lib/doc-import/docx-reader";
import { MAX_PDF_PAGES, PdfTooManyPagesError, PdfTooSlowError, readPdfParagraphs } from "@/lib/doc-import/pdf-reader";
import { buildDocPreview, confirmDocImport, type ConfirmInput, type ConfirmResult, type DocPreview } from "@/lib/doc-import/import-service";
import type { DocParagraph } from "@/lib/doc-import/types";
import { duplicateKey, parseImportRows, type ImportRowError } from "@/lib/question-import";
import { readQuestionSheet } from "@/lib/question-import-xlsx";

// Các action này được gọi từ mã trình duyệt (form xem trước gọi xác nhận bằng JavaScript):
// luôn TRẢ VỀ kết quả, không dùng redirect(). Hết phiên thì báo needLogin để giao diện hiện link đăng nhập lại.

export type ImportState =
  | {
      ok?: boolean;
      imported?: number;
      fatal?: string;
      errors?: ImportRowError[];
      errorCount?: number;
    }
  | undefined;

export type QuestionFileState =
  | undefined
  | { kind: "excel"; result: ImportState }
  | { kind: "preview"; id: string; subjectId: string; preview: DocPreview }
  | { kind: "error"; message: string; needLogin?: boolean };

const MAX_EXCEL_BYTES = 1024 * 1024; // 1 MB
const MAX_DOC_BYTES = 4 * 1024 * 1024; // 4 MB (Word, PDF)
const MAX_ERRORS_SHOWN = 100;
const SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại rồi chọn file lần nữa.";

async function currentTeacherId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user && user.role === "TEACHER" ? user.id : null;
}

/**
 * Nhập câu hỏi từ file Excel. TẤT CẢ HOẶC KHÔNG: chỉ lưu khi mọi dòng đều hợp lệ,
 * để giáo viên sửa file rồi tải lại mà không sợ có câu bị lưu dở dang hay bị lặp.
 * `bytes` đã được kiểm tra là zip an toàn (isSafeZip) có xl/workbook.xml.
 */
async function importExcel(userId: string, subjectId: string, bytes: Uint8Array): Promise<ImportState> {
  let rows: string[][];
  try {
    rows = await readQuestionSheet(bytes);
  } catch {
    return {
      fatal: "Không đọc được file. Hãy lưu lại dưới dạng Excel .xlsx (không phải .xls hay .csv) rồi thử lại.",
    };
  }

  const parsed = parseImportRows(rows, subjectId);
  if (!parsed.ok) return { fatal: parsed.fatal };

  // Câu đã có trong ngân hàng (cùng môn, cùng dạng, cùng nội dung) cũng bị báo: tải lại cùng một file sẽ không tạo câu trùng.
  const existing = await db.question.findMany({
    where: { authorId: userId, subjectId, deletedAt: null },
    select: { type: true, content: true },
  });
  const have = new Set(existing.map((q) => duplicateKey(q.type, q.content)));

  const errors = [...parsed.errors];
  const toCreate = [];
  for (const q of parsed.valid) {
    if (have.has(duplicateKey(q.data.type, q.data.content))) {
      errors.push({
        row: q.row,
        messages: ["Câu này đã có trong ngân hàng câu hỏi của bạn (cùng môn, dạng và nội dung)."],
      });
    } else {
      toCreate.push(q);
    }
  }

  if (errors.length > 0) {
    errors.sort((a, b) => a.row - b.row);
    return {
      errors: errors.slice(0, MAX_ERRORS_SHOWN),
      errorCount: errors.length,
    };
  }

  await db.$transaction(
    toCreate.map(({ data: q }) =>
      db.question.create({
        data: {
          authorId: userId,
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

/**
 * Bước 1: nhận file Excel, Word hoặc PDF. Loại file xác định theo NỘI DUNG (không tin đuôi file hay loại do trình duyệt báo).
 * Excel nhập thẳng như trước. Word/PDF chỉ đọc và trả về bản xem trước: chưa lưu gì.
 */
export async function readQuestionFileAction(_state: QuestionFileState, formData: FormData): Promise<QuestionFileState> {
  const userId = await currentTeacherId();
  if (!userId) return { kind: "error", message: SESSION_EXPIRED, needLogin: true };

  const subjectId = typeof formData.get("subjectId") === "string" ? (formData.get("subjectId") as string) : "";
  if (!subjectId || (await db.subject.count({ where: { id: subjectId } })) === 0) {
    return { kind: "error", message: "Hãy chọn môn cho các câu hỏi sắp nhập." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return {
      kind: "error",
      message: "Hãy chọn một file Excel (.xlsx), Word (.docx) hoặc PDF.",
    };
  if (file.size > MAX_DOC_BYTES)
    return {
      kind: "error",
      message: "File quá lớn (Word, PDF tối đa 4 MB; Excel tối đa 1 MB). Hãy chia thành nhiều file nhỏ hơn.",
    };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = await detectFileKind(bytes);
  if (!kind) {
    return {
      kind: "error",
      message:
        "File không phải Excel (.xlsx), Word (.docx) hoặc PDF hợp lệ (hoặc quá lớn khi giải nén). File .doc, .xls cũ hãy mở rồi lưu lại dưới dạng .docx, .xlsx.",
    };
  }

  if (kind === "xlsx") {
    if (file.size > MAX_EXCEL_BYTES)
      return {
        kind: "error",
        message: "File Excel quá lớn (tối đa 1 MB). Hãy chia thành nhiều file nhỏ hơn.",
      };
    return {
      kind: "excel",
      result: await importExcel(userId, subjectId, bytes),
    };
  }

  let paras: DocParagraph[];
  if (kind === "docx") {
    try {
      paras = await readDocxParagraphs(bytes);
    } catch {
      return {
        kind: "error",
        message: "Không đọc được file Word. Hãy mở bằng Word, lưu lại dưới dạng .docx rồi thử lại.",
      };
    }
  } else {
    try {
      paras = await readPdfParagraphs(bytes);
    } catch (e) {
      if (e instanceof PdfTooSlowError) {
        return { kind: "error", message: "File PDF quá phức tạp, đọc quá lâu. Hãy dùng file Word hoặc tách PDF thành nhiều file nhỏ hơn." };
      }
      if (e instanceof PdfTooManyPagesError) {
        return {
          kind: "error",
          message: `File PDF có ${e.pages} trang, nhiều hơn mức cho phép ${MAX_PDF_PAGES} trang. Hãy tách thành nhiều file nhỏ hơn.`,
        };
      }
      return { kind: "error", message: "Không đọc được file PDF (file hỏng hoặc có mật khẩu). Hãy xuất lại file PDF rồi thử lại." };
    }
    if (paras.length === 0) {
      return {
        kind: "error",
        message: "File PDF không có chữ (có thể là ảnh chụp hoặc bản scan) nên không đọc được. Hãy dùng file Word hoặc PDF xuất từ Word.",
      };
    }
  }

  const fileName = file.name.slice(0, 200);
  const preview = await buildDocPreview(userId, subjectId, fileName, paras);
  if (preview.questions.length === 0) {
    return {
      kind: "error",
      message: 'Không tìm thấy câu hỏi nào. Mỗi câu cần bắt đầu bằng "Câu 1", "Câu 2"…, các phương án bắt đầu bằng A, B, C, D.',
    };
  }
  return { kind: "preview", id: crypto.randomUUID(), subjectId, preview };
}

/** Bước 2: lưu các câu giáo viên đã chọn ở bản xem trước (máy chủ kiểm tra lại toàn bộ). */
export async function confirmDocImportAction(input: ConfirmInput): Promise<ConfirmResult & { needLogin?: boolean }> {
  const userId = await currentTeacherId();
  if (!userId) return { ok: false, message: SESSION_EXPIRED, needLogin: true };
  if (typeof input !== "object" || input === null)
    return {
      ok: false,
      message: "Dữ liệu gửi lên không hợp lệ. Hãy đọc lại file.",
    };
  const result = await confirmDocImport(userId, input);
  if (result.ok) {
    revalidatePath("/teacher/questions");
    if (result.examId) revalidatePath("/teacher/exams");
  }
  return result;
}
