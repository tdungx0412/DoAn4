// Nhận diện câu hỏi chọn 1 đáp án trong đề tự gõ (hàm thuần). Quy tắc: spec nhập Word/PDF mục 4.3.
// Không đoán đáp án: không có nguồn nào thì gắn cờ no_answer, các nguồn khác nhau thì answer_conflict.
import { MAX_IMPORT_ROWS } from "@/lib/question-import";
import { isAnswerKeyStart, parseAnswerKey, parseInlineAnswer } from "./answer-key";
import { escapeDollar } from "./to-rows";
import { LETTERS, type DocFlag, type DocParagraph, type DocRun, type Letter, type ParsedDocQuestion, type RunMarks } from "./types";

export type RecognizeResult = { questions: ParsedDocQuestion[]; warnings: string[] };

const QUESTION_RE = /^câu\s*(\d{1,4})\s*[:.)]?\s*(.*)$/iu;
const SECTION_RE = /^phần\s+(?:[IVX]+|\d+)(?:[.:\s]|$)/iu;
/** Phương án: chữ cái, (chữ thường thừa + "." như "Ba." của file chuyển từ PDF), rồi dấu hoặc khoảng trắng. */
const OPTION_RE = /^([A-D])(?:([a-f])\.\s*|[.):]\s*|\s+|$)(.*)$/u;
const LOWER_ITEM_RE = /^[a-d][.)]/u;
/** Dòng kết thúc đề ("--- HẾT ---", lời dặn thí sinh): các dòng sau đó không thuộc câu nào. */
const END_RE = /^[-–—_*=.\s]*hết[-–—_*=.!\s]*$|^\(?\s*(?:thí\s*sinh\s+không\s+được|cán\s*bộ\s+coi\s+thi)/iu;
/** Chân trang/đầu trang của PDF ("Trang 1/2 - Mã đề 101"): bỏ qua, không làm đứt câu đang đọc. */
const PAGE_PART = String.raw`(?:trang\s*\d+(?:\s*\/\s*\d+)?|mã\s*đề(?:\s*thi)?\s*:?\s*\d+)`;
const PAGE_RE = new RegExp(`^${PAGE_PART}(?:[\\s\\-–|,]+${PAGE_PART})*$`, "iu");
// Giới hạn độ dài giống bộ kiểm tra câu hỏi (question-schemas): nội dung 5000, mỗi phương án 1000 ký tự.
const MAX_CONTENT = 5000;
const MAX_OPTION = 1000;

type Item = { parts: string[]; paras: DocParagraph[] };
type Block = { number: number; head: DocParagraph; headRest: string; lines: DocParagraph[] };

const FLAG_ORDER: DocFlag[] = [
  "no_answer",
  "answer_conflict",
  "missing_options",
  "unsupported_type",
  "too_long",
  "layout_fixed",
  "has_math",
  "has_image",
  "has_dollar",
  "duplicate_bank",
  "duplicate_file",
];

const clean = (parts: readonly string[]) => parts.join(" ").replace(/\s+/g, " ").trim();

/** Các loại định dạng xét theo thứ tự; mỗi loại chỉ tính khi đúng MỘT phương án có nó. */
const FORMAT_KINDS: ((m: RunMarks) => boolean)[] = [
  (m) => m.highlight !== null,
  (m) => m.shading !== null,
  (m) => m.underline,
  (m) => m.color !== null,
  (m) => m.bold,
];

function formatAnswers(options: Map<Letter, Item>): Set<Letter> {
  const found = new Set<Letter>();
  for (const has of FORMAT_KINDS) {
    const marked = LETTERS.filter((l) => options.get(l)!.paras.some((p) => p.runs.some((r) => r.text.trim() !== "" && has(r.marks))));
    if (marked.length === 1) found.add(marked[0]);
  }
  return found;
}

/** Cắt một đoạn theo vị trí ký tự (giữ định dạng của từng phần) để tách nhiều phương án trên cùng một dòng. */
function sliceParagraph(p: DocParagraph, start: number, end: number): DocParagraph {
  const runs: DocRun[] = [];
  let pos = 0;
  for (const r of p.runs) {
    const s = Math.max(start, pos);
    const e = Math.min(end, pos + r.text.length);
    if (e > s) runs.push({ text: r.text.slice(s - pos, e - pos), marks: r.marks });
    pos += r.text.length;
  }
  return { text: clean(runs.map((r) => r.text)), runs, hasMath: p.hasMath, hasImage: p.hasImage };
}

/**
 * "A. 1   B. 2   C. 4   D. 9" (hoặc 2 phương án một dòng) → mỗi phương án một đoạn.
 * Chỉ tách dòng bắt đầu bằng "X." hoặc "X)" và chỉ ở các chữ cái kế tiếp theo đúng thứ tự, cũng có "." hoặc ")",
 * để tên viết tắt trong phương án ("B. A. Smith, D. Ricardo") không bị tách nhầm.
 */
function splitInlineOptions(p: DocParagraph): DocParagraph[] {
  const raw = p.runs.map((r) => r.text).join("");
  const start = raw.match(/^\s*([A-D])[.)]/u);
  if (!start) return [p];
  const cuts: number[] = [];
  let from = start[0].length;
  for (let k = LETTERS.indexOf(start[1] as Letter) + 1; k < LETTERS.length; k++) {
    const re = new RegExp(`\\s${LETTERS[k]}[.)]\\s`, "gu");
    re.lastIndex = from;
    const m = re.exec(raw);
    if (!m) break;
    cuts.push(m.index + 1);
    from = m.index + m[0].length;
  }
  if (cuts.length === 0) return [p];
  const bounds = [0, ...cuts, raw.length];
  return bounds.slice(0, -1).map((s, i) => sliceParagraph(p, s, bounds[i + 1]));
}

function analyze(block: Block, key: Map<number, Letter>): ParsedDocQuestion {
  const flags = new Set<DocFlag>();
  const content: Item = { parts: [block.headRest], paras: [block.head] };
  const options = new Map<Letter, Item>();
  const inline = new Set<Letter>();
  let current = content;

  for (const para of block.lines.flatMap(splitInlineOptions)) {
    const text = para.text.trim();
    const ans = parseInlineAnswer(text);
    if (ans) {
      inline.add(ans);
      continue;
    }
    const expected = LETTERS[options.size];
    const m = expected ? text.match(OPTION_RE) : null;
    if (m && m[1] === expected) {
      if (m[2]) flags.add("layout_fixed");
      current = { parts: [m[3]], paras: [para] };
      options.set(expected, current);
    } else {
      current.parts.push(text);
      current.paras.push(para);
    }
  }

  // Chữ cái phương án nằm ở cuối một dòng nối tiếp ("Xanh Ximông, R. Oen D"): tách thành phương án đó.
  while (options.size > 0 && options.size < 4) {
    const missing = LETTERS[options.size];
    const last = options.get(LETTERS[options.size - 1])!;
    const tail = new RegExp(`\\s${missing}$`, "u");
    const idx = last.paras.findIndex((p, i) => i > 0 && tail.test(p.text.trim()));
    if (idx < 0) break;
    const moved: Item = { parts: last.parts.splice(idx), paras: last.paras.splice(idx) };
    moved.parts[0] = moved.parts[0].trim().replace(tail, "");
    options.set(missing, moved);
    flags.add("layout_fixed");
  }

  const allParas = [content, ...options.values()].flatMap((i) => i.paras);
  if (allParas.some((p) => p.hasMath)) flags.add("has_math");
  if (allParas.some((p) => p.hasImage)) flags.add("has_image");

  const contentText = clean(content.parts);
  let finalOptions: Record<Letter, string> | null = null;
  let answer: Letter | null = null;

  if (options.size === 4) {
    finalOptions = { A: "", B: "", C: "", D: "" };
    for (const l of LETTERS) finalOptions[l] = clean(options.get(l)!.parts);
    const sources = new Set<Letter>([...inline, ...formatAnswers(options)]);
    const fromKey = key.get(block.number);
    if (fromKey) sources.add(fromKey);
    if (escapeDollar(contentText).length > MAX_CONTENT || LETTERS.some((l) => escapeDollar(finalOptions![l]).length > MAX_OPTION)) {
      flags.add("too_long");
    }
    if (sources.size === 1) answer = [...sources][0];
    else flags.add(sources.size === 0 ? "no_answer" : "answer_conflict");
  } else {
    // Không có phương án A (câu Đúng/Sai a) b) c) d), câu trả lời ngắn) hoặc thiếu phương án.
    const hasLowerItems = content.paras.some((p) => LOWER_ITEM_RE.test(p.text.trim()));
    flags.add(options.size === 0 || hasLowerItems ? "unsupported_type" : "missing_options");
    flags.delete("layout_fixed");
  }

  if ([contentText, ...Object.values(finalOptions ?? {})].some((t) => t.includes("$"))) flags.add("has_dollar");

  return {
    number: block.number,
    content: contentText,
    options: finalOptions,
    answer,
    flags: FLAG_ORDER.filter((f) => flags.has(f)),
  };
}

/** Đọc các câu chọn 1 đáp án từ các đoạn của tài liệu. Phần trước "Câu 1" và tiêu đề "PHẦN …" bị bỏ. */
export function recognizeQuestions(paras: readonly DocParagraph[]): RecognizeResult {
  const blocks: Block[] = [];
  const keyParas: DocParagraph[] = [];
  let current: Block | null = null;
  let inKey = false;

  for (const para of paras) {
    const text = para.text.trim();
    if (!text || PAGE_RE.test(text)) continue;
    if (inKey) {
      keyParas.push(para);
      continue;
    }
    if (END_RE.test(text)) {
      current = null;
      continue;
    }
    if (isAnswerKeyStart(text)) {
      inKey = true;
      keyParas.push(para);
      continue;
    }
    const q = text.match(QUESTION_RE);
    if (q) {
      current = { number: Number(q[1]), head: para, headRest: q[2], lines: [] };
      blocks.push(current);
    } else if (SECTION_RE.test(text)) {
      current = null; // bỏ tiêu đề phần và lời dẫn đến câu kế tiếp
    } else if (current) {
      current.lines.push(para);
    }
  }

  const key = parseAnswerKey(keyParas);
  const questions = blocks.map((b) => analyze(b, key));
  const warnings: string[] = [];
  const numbers = questions.map((q) => q.number);
  if (numbers.some((n, i) => i > 0 && n !== numbers[i - 1] + 1)) {
    warnings.push("Số thứ tự câu trong file không liên tiếp hoặc bị trùng. Hãy kiểm tra xem có câu nào bị đọc sót hoặc gõ nhầm số không.");
  }
  if (questions.length > MAX_IMPORT_ROWS) {
    warnings.push(`File có ${questions.length} câu, nhiều hơn mức cho phép ${MAX_IMPORT_ROWS} câu mỗi lần. Hãy chia thành nhiều file.`);
  }
  return { questions, warnings };
}
