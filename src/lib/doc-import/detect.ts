import JSZip from "jszip";
import { isSafeZip } from "@/lib/zip-safety";

export type FileKind = "xlsx" | "docx" | "pdf";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/**
 * Loại file theo NỘI DUNG thật (không tin đuôi file hay loại do trình duyệt báo).
 * File zip phải qua isSafeZip (chống "bom nén") trước khi mở danh sách file bên trong.
 */
export async function detectFileKind(bytes: Uint8Array): Promise<FileKind | null> {
  // PDF cho phép vài byte rác trước "%PDF-": tìm trong 1 KB đầu.
  const head = bytes.subarray(0, 1024);
  for (let i = 0; i + PDF_MAGIC.length <= head.length; i++) {
    if (PDF_MAGIC.every((b, j) => head[i + j] === b)) return "pdf";
  }
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || !isSafeZip(bytes)) return null;
  try {
    const zip = await JSZip.loadAsync(bytes);
    if (zip.file("word/document.xml")) return "docx";
    if (zip.file("xl/workbook.xml")) return "xlsx";
  } catch {
    // zip hỏng
  }
  return null;
}
