// Đọc word/document.xml của file .docx thành các đoạn có định dạng (hàm thuần, chỉ đọc chuỗi XML, không chạy gì).
import type { DocParagraph, DocRun, RunMarks } from "./types";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e: string) => {
    if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return ENTITIES[e];
  });
}

/** Giá trị thuộc tính w:val (hoặc thuộc tính khác) của thẻ đầu tiên có tên `tag` trong chuỗi rPr. */
function attr(rPr: string, tag: string, name = "w:val"): string | null | undefined {
  const m = rPr.match(new RegExp(`<${tag}(\\s[^>]*)?/?>`));
  if (!m) return undefined; // không có thẻ
  const a = (m[1] ?? "").match(new RegExp(`${name}="([^"]*)"`));
  return a ? a[1] : null; // có thẻ, không có thuộc tính
}

const OFF = new Set(["0", "false", "off", "none"]);

function marksOf(rPr: string): RunMarks {
  const b = attr(rPr, "w:b");
  const u = attr(rPr, "w:u");
  const color = attr(rPr, "w:color");
  const hl = attr(rPr, "w:highlight");
  const fill = attr(rPr, "w:shd", "w:fill");
  const realColor = color && color.toLowerCase() !== "auto" && color !== "000000" ? color.toUpperCase() : null;
  const realFill = fill && fill.toLowerCase() !== "auto" && fill.toUpperCase() !== "FFFFFF" ? fill.toUpperCase() : null;
  return {
    bold: b !== undefined && !(b !== null && OFF.has(b.toLowerCase())),
    underline: u !== undefined && u !== null && !OFF.has(u.toLowerCase()),
    color: realColor,
    highlight: hl && !OFF.has(hl.toLowerCase()) ? hl : null,
    shading: realFill,
  };
}

/** Chữ của một run: các <w:t>, <w:tab/> và <w:br/> (xuống dòng mềm) thành dấu cách. */
function runText(r: string): string {
  let out = "";
  for (const m of r.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br(?:\s[^>]*)?\/>|<w:cr\/>/g)) {
    out += m[1] !== undefined ? decode(m[1]) : " ";
  }
  return out;
}

function parseParagraph(p: string): DocParagraph {
  const runs: DocRun[] = [];
  // Công thức Word (<m:oMath>) không được chuyển thành chữ thường: bỏ khỏi phần chữ, chỉ gắn cờ hasMath.
  const withoutMath = p.replace(/<m:oMathPara[\s\S]*?<\/m:oMathPara>|<m:oMath[\s>][\s\S]*?<\/m:oMath>/g, "");
  for (const m of withoutMath.matchAll(/<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>/g)) {
    const body = m[1];
    const text = runText(body);
    if (!text) continue;
    const rPr = body.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1] ?? "";
    runs.push({ text, marks: marksOf(rPr) });
  }
  return {
    text: runs.map((r) => r.text).join("").replace(/\s+/g, " ").trim(),
    runs,
    hasMath: /<m:oMath[\s>]/.test(p),
    hasImage: /<w:drawing[\s>]|<w:pict[\s>]|<v:imagedata[\s>]/.test(p),
  };
}

/**
 * Các đoạn của tài liệu theo thứ tự. Đoạn trong ô bảng cũng là đoạn riêng (để đọc được bảng đáp án).
 * Bỏ đoạn rỗng. Công thức Word không được chuyển thành chữ: chỉ gắn cờ hasMath.
 */
export function parseDocumentXml(xml: string): DocParagraph[] {
  const out: DocParagraph[] = [];
  for (const m of xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)) {
    const para = parseParagraph(m[1]);
    if (para.text) out.push(para);
  }
  return out;
}
