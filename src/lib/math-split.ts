export type MathSegment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "display"; value: string };

// $$...$$ (công thức riêng dòng) hoặc $...$ (công thức trong dòng, không xuống dòng).
const MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;

/**
 * Tách văn bản thành các đoạn chữ và công thức.
 * Viết \$ để hiển thị dấu đô la thường.
 */
export function splitMath(input: string): MathSegment[] {
  // Thay \$ bằng ký tự tạm để không bị nhận nhầm là mở/đóng công thức.
  const ESCAPED = "\u0000";
  const prepared = input.replace(/\\\$/g, ESCAPED);
  const restore = (s: string) => s.replaceAll(ESCAPED, "$");

  const segments: MathSegment[] = [];
  let last = 0;
  for (const match of prepared.matchAll(MATH_PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ type: "text", value: restore(prepared.slice(last, index)) });
    const raw = match[0];
    if (raw.startsWith("$$")) {
      segments.push({ type: "display", value: restore(raw.slice(2, -2).trim()) });
    } else {
      segments.push({ type: "inline", value: restore(raw.slice(1, -1).trim()) });
    }
    last = index + raw.length;
  }
  if (last < prepared.length) segments.push({ type: "text", value: restore(prepared.slice(last)) });
  return segments;
}
