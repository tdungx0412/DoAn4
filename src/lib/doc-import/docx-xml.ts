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

// Chỉ dùng indexOf, không dùng biểu thức chính quy kiểu "<w:p>[\\s\\S]*?</w:p>": với thẻ mở không có thẻ đóng,
// biểu thức lười quét lại tới cuối chuỗi ở mỗi vị trí (thời gian bình phương), một file Word cố ý tạo ra (20 MB khi giải nén)
// có thể làm treo máy chủ hàng giờ. Mỗi hàm dưới đây quét chuỗi một lần; thiếu thẻ đóng thì dừng.

/** Vị trí thẻ mở <name (theo sau là khoảng trắng, ">" hoặc "/") từ vị trí from; -1 nếu không có. */
function findOpen(s: string, name: string, from: number): number {
  const needle = "<" + name;
  for (let i = s.indexOf(needle, from); i >= 0; i = s.indexOf(needle, i + 1)) {
    const c = s[i + needle.length];
    if (c === ">" || c === "/" || c === " " || c === "\t" || c === "\n" || c === "\r") return i;
  }
  return -1;
}

type Element = { start: number; end: number; tag: string; body: string };

/** Các phần tử <name ...>...</name> (hoặc <name/>) theo thứ tự, không lồng nhau. Gặp thẻ hỏng thì dừng. */
function* elements(s: string, name: string): Generator<Element> {
  const close = "</" + name + ">";
  let pos = 0;
  for (;;) {
    const i = findOpen(s, name, pos);
    if (i < 0) return;
    const gt = s.indexOf(">", i);
    if (gt < 0) return;
    const tag = s.slice(i, gt + 1);
    if (s[gt - 1] === "/") {
      yield { start: i, end: gt + 1, tag, body: "" };
      pos = gt + 1;
      continue;
    }
    const e = s.indexOf(close, gt + 1);
    if (e < 0) return;
    yield { start: i, end: e + close.length, tag, body: s.slice(gt + 1, e) };
    pos = e + close.length;
  }
}

/** Bỏ các phần tử name khỏi chuỗi. */
function removeElements(s: string, name: string): string {
  let out = "";
  let pos = 0;
  for (const el of elements(s, name)) {
    out += s.slice(pos, el.start);
    pos = el.end;
  }
  return out + s.slice(pos);
}

/** Giá trị thuộc tính w:val (hoặc thuộc tính khác) của thẻ đầu tiên có tên tag trong chuỗi rPr. */
function attr(rPr: string, tag: string, name = "w:val"): string | null | undefined {
  const i = findOpen(rPr, tag, 0);
  if (i < 0) return undefined; // không có thẻ
  const gt = rPr.indexOf(">", i);
  const t = rPr.slice(i, gt < 0 ? rPr.length : gt);
  const a = t.indexOf(" " + name + "=\"");
  if (a < 0) return null; // có thẻ, không có thuộc tính
  const from = a + name.length + 3;
  const q = t.indexOf("\"", from);
  return q < 0 ? null : t.slice(from, q);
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
  let pos = 0;
  for (;;) {
    const i = r.indexOf("<w:", pos);
    if (i < 0) return out;
    const gt = r.indexOf(">", i);
    if (gt < 0) return out;
    const name = r.slice(i + 3, gt).split(/[\s/]/, 1)[0];
    if (name === "t") {
      if (r[gt - 1] === "/") {
        pos = gt + 1;
        continue;
      }
      const e = r.indexOf("</w:t>", gt + 1);
      if (e < 0) return out;
      out += decode(r.slice(gt + 1, e));
      pos = e + 6;
    } else {
      if (name === "tab" || name === "br" || name === "cr") out += " ";
      pos = gt + 1;
    }
  }
}

function parseParagraph(p: string): DocParagraph {
  const runs: DocRun[] = [];
  // Công thức Word (<m:oMath>) không được chuyển thành chữ thường: bỏ khỏi phần chữ, chỉ gắn cờ hasMath.
  const withoutMath = removeElements(removeElements(p, "m:oMathPara"), "m:oMath");
  for (const { body } of elements(withoutMath, "w:r")) {
    const text = runText(body);
    if (!text) continue;
    const a = body.indexOf("<w:rPr>");
    const b = a < 0 ? -1 : body.indexOf("</w:rPr>", a);
    runs.push({ text, marks: marksOf(b < 0 ? "" : body.slice(a + 7, b)) });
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
  for (const { body } of elements(xml, "w:p")) {
    const para = parseParagraph(body);
    if (para.text) out.push(para);
  }
  return out;
}
