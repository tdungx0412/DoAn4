import { extractTextItems, getDocumentProxy } from "unpdf";
import type { DocParagraph } from "./types";

export const MAX_PDF_PAGES = 60;

export class PdfTooManyPagesError extends Error {
  readonly code = "TOO_MANY_PAGES";
  constructor(readonly pages: number) {
    super("TOO_MANY_PAGES");
  }
}

/** Đọc quá lâu hoặc quá nhiều mảnh chữ (file PDF cố ý gây chậm): dừng để không chiếm máy chủ. */
export class PdfTooSlowError extends Error {
  readonly code = "TOO_SLOW";
  constructor() {
    super("TOO_SLOW");
  }
}

export const MAX_PDF_MS = 20_000;
export const MAX_PDF_ITEMS = 200_000;

const NO_MARKS = { bold: false, underline: false, color: null, highlight: null, shading: null };

/**
 * Đọc chữ của file PDF thành các dòng (mỗi dòng một DocParagraph, không có định dạng: PDF không cho biết chữ nào được tô màu,
 * nên đáp án chỉ lấy từ dòng "Đáp án: X" hoặc bảng đáp án). Các mảnh chữ cùng độ cao (y) gộp thành một dòng, xếp trái sang phải.
 * PDF ảnh scan không có chữ → mảng rỗng. Bản pdf.js đóng gói trong unpdf không dùng eval/new Function (đã kiểm tra), nên file PDF không chạy được mã.
 */
export async function readPdfParagraphs(
  bytes: Uint8Array,
  { maxPages = MAX_PDF_PAGES, maxMs = MAX_PDF_MS, maxItems = MAX_PDF_ITEMS }: { maxPages?: number; maxMs?: number; maxItems?: number } = {},
): Promise<DocParagraph[]> {
  const deadline = Date.now() + maxMs;
  // pdf.js có thể chiếm (detach) bộ đệm truyền vào: đưa bản sao.
  const pdf = await getDocumentProxy(bytes.slice());
  try {
    if (pdf.numPages > maxPages) throw new PdfTooManyPagesError(pdf.numPages);
    const out: DocParagraph[] = [];
    let itemCount = 0;
    // Đọc từng trang để kiểm tra thời gian giữa các trang.
    for (let page = 1; page <= pdf.numPages; page++) {
      if (Date.now() > deadline) throw new PdfTooSlowError();
      const pageItems = (await extractTextItems(pdf, { pages: [page] })).items[0] ?? [];
      itemCount += pageItems.length;
      if (itemCount > maxItems) throw new PdfTooSlowError();
      // Gom theo dòng: xếp theo y (gốc toạ độ PDF ở dưới cùng: y lớn là dòng trên), mảnh lệch dưới nửa cỡ chữ so với dòng đang gom là cùng dòng.
      const sorted = pageItems.filter((it) => it.str.trim()).sort((a, b) => b.y - a.y);
      const lines: { y: number; size: number; parts: { x: number; end: number; str: string }[] }[] = [];
      for (const it of sorted) {
        const size = it.fontSize || it.height || 10;
        const line = lines.at(-1);
        const part = { x: it.x, end: it.x + it.width, str: it.str };
        if (line && Math.abs(line.y - it.y) < Math.max(line.size, size) / 2) line.parts.push(part);
        else lines.push({ y: it.y, size, parts: [part] });
      }
      for (const line of lines) {
        line.parts.sort((a, b) => a.x - b.x);
        let text = "";
        let prevEnd = -Infinity;
        for (const part of line.parts) {
          // Có khoảng hở giữa hai mảnh thì chèn dấu cách.
          if (text && !/\s$/.test(text) && !/^\s/.test(part.str) && part.x - prevEnd > line.size * 0.15) text += " ";
          text += part.str;
          prevEnd = part.end;
        }
        text = text.replace(/\s+/g, " ").trim();
        if (text) out.push({ text, runs: [{ text, marks: NO_MARKS }], hasMath: false, hasImage: false });
      }
    }
    return out;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
