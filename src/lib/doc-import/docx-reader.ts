import JSZip from "jszip";
import { parseDocumentXml } from "./docx-xml";
import type { DocParagraph } from "./types";

/**
 * Đọc file .docx thành các đoạn có định dạng. Người gọi phải kiểm tra isSafeZip (chống "bom nén") TRƯỚC khi gọi hàm này.
 * Ném lỗi nếu file không có word/document.xml (không phải tài liệu Word).
 */
export async function readDocxParagraphs(bytes: Uint8Array): Promise<DocParagraph[]> {
  const zip = await JSZip.loadAsync(bytes);
  const entry = zip.file("word/document.xml");
  if (!entry) throw new Error("NOT_DOCX");
  return parseDocumentXml(await entry.async("string"));
}
