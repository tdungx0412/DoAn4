import { parseQuestionForm, type QuestionInput, type QuestionLevel, type QuestionType } from "@/lib/question-schemas";

// Đọc và kiểm tra các dòng lấy từ file Excel. Không phụ thuộc thư viện Excel nên test được dễ dàng.
// Mọi luật về nội dung câu hỏi dùng lại `parseQuestionForm` (cùng bộ kiểm tra với form soạn câu hỏi).

export const MAX_IMPORT_ROWS = 500;

export const TEMPLATE_HEADER = ["Dạng", "Nội dung", "Mức độ", "Chuyên đề", "A / ý a", "B / ý b", "C / ý c", "D / ý d", "Đáp án đúng", "Giải thích"];

export type ImportRowError = { row: number; messages: string[] };
export type ImportedQuestion = { row: number; data: QuestionInput };
export type ImportParseResult =
  | { ok: false; fatal: string }
  | { ok: true; valid: ImportedQuestion[]; errors: ImportRowError[]; totalRows: number };

type Column = "type" | "content" | "level" | "topic" | "A" | "B" | "C" | "D" | "answer" | "explanation";

const stripDiacritics = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");

/** Chuẩn hóa tên cột/giá trị để so khớp: bỏ dấu, chữ thường, bỏ mọi ký tự không phải chữ hoặc số. */
const key = (s: string) => stripDiacritics(s).toLowerCase().replace(/[^a-z0-9]/g, "");

const HEADER_ALIASES: Record<Column, string[]> = {
  type: ["dang", "dangcauhoi", "loai"],
  content: ["noidung", "cauhoi"],
  level: ["mucdo", "dokho"],
  topic: ["chuyende", "chude"],
  A: ["a", "aya", "dapana", "ya"],
  B: ["b", "byb", "dapanb", "yb"],
  C: ["c", "cyc", "dapanc", "yc"],
  D: ["d", "dyd", "dapand", "yd"],
  answer: ["dapandung", "dapan"],
  explanation: ["giaithich", "loigiai"],
};

export function normalizeType(raw: string): QuestionType | null {
  const k = key(raw);
  if (["chon1", "chon1dapan", "tracnghiem", "abcd", "mc", "single", "singlechoice"].includes(k)) return "SINGLE_CHOICE";
  if (["dungsai", "ds", "4y", "truefalse", "tf"].includes(k)) return "TRUE_FALSE";
  if (["traloingan", "tralo", "tl", "ngan", "so", "shortanswer"].includes(k)) return "SHORT_ANSWER";
  // "Trả lời" đứng một mình cũng hiểu là trả lời ngắn.
  if (k === "traloi") return "SHORT_ANSWER";
  return null;
}

export function normalizeLevel(raw: string): QuestionLevel | null {
  const k = key(raw);
  if (k === "") return "THONG_HIEU"; // bỏ trống thì lấy mặc định
  if (["nhanbiet", "nb", "1"].includes(k)) return "NHAN_BIET";
  if (["thonghieu", "th", "2"].includes(k)) return "THONG_HIEU";
  if (["vandung", "vd", "3"].includes(k)) return "VAN_DUNG";
  if (["vandungcao", "vdc", "4"].includes(k)) return "VAN_DUNG_CAO";
  return null;
}

/** "ĐĐSĐ", "DDSD", "Đ,Đ,S,Đ", "Đúng Đúng Sai Đúng", "T F T F": 4 giá trị Đúng/Sai theo thứ tự ý a-d. */
export function parseTrueFalseKey(raw: string): boolean[] | null {
  const up = stripDiacritics(raw).toUpperCase().trim();
  if (!up) return null;
  const toBool = (t: string): boolean | null => {
    if (["D", "DUNG", "T", "TRUE", "1"].includes(t)) return true;
    if (["S", "SAI", "F", "FALSE", "0"].includes(t)) return false;
    return null;
  };
  const tokens = /^[DSTF01]{4}$/.test(up) ? up.split("") : up.split(/[^A-Z01]+/).filter(Boolean);
  if (tokens.length !== 4) return null;
  const out = tokens.map(toBool);
  return out.every((v) => v !== null) ? (out as boolean[]) : null;
}

const FIELD_LABEL: Record<string, string> = {
  type: "Dạng",
  subjectId: "Môn",
  content: "Nội dung",
  level: "Mức độ",
  topic: "Chuyên đề",
  explanation: "Giải thích",
  imageUrl: "Ảnh",
  correct: "Đáp án đúng",
  correctText: "Đáp án đúng",
  option_A: "Cột A",
  option_B: "Cột B",
  option_C: "Cột C",
  option_D: "Cột D",
  tf_a: "Cột A (ý a)",
  tf_b: "Cột B (ý b)",
  tf_c: "Cột C (ý c)",
  tf_d: "Cột D (ý d)",
};
const labelOf = (k: string) => FIELD_LABEL[k] ?? (k.startsWith("tfCorrect_") ? "Đáp án đúng" : k);

const normalizeContent = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Khóa để phát hiện câu trùng (cùng dạng và cùng nội dung, bỏ qua hoa thường và khoảng trắng thừa). */
export function duplicateKey(type: string, content: string): string {
  return `${type}|${normalizeContent(content)}`;
}

/**
 * Kiểm tra toàn bộ các dòng của sheet (dòng đầu là tiêu đề). Không lưu gì cả: trả về các câu hợp lệ và lỗi từng dòng.
 * Số dòng trong kết quả là số dòng trong file Excel (tiêu đề là dòng 1, dữ liệu bắt đầu ở dòng 2).
 */
export function parseImportRows(
  rows: readonly (readonly string[])[],
  subjectId: string,
  /** Nhập từ Word/PDF tự kiểm trùng theo cả phương án nên tắt kiểm trùng theo nội dung ở đây. */
  { detectDuplicates = true }: { detectDuplicates?: boolean } = {},
): ImportParseResult {
  if (rows.length === 0) return { ok: false, fatal: "File trống, không thấy dòng nào." };

  // Tìm cột theo tên tiêu đề nên giáo viên đổi thứ tự cột vẫn dùng được.
  const header = rows[0].map((h) => key(h ?? ""));
  const col = {} as Record<Column, number>;
  for (const column of Object.keys(HEADER_ALIASES) as Column[]) {
    col[column] = header.findIndex((h) => HEADER_ALIASES[column].includes(h));
  }
  const missing = (["type", "content", "answer"] as const).filter((c) => col[c] === -1);
  if (missing.length > 0) {
    const names = { type: "Dạng", content: "Nội dung", answer: "Đáp án đúng" } as const;
    return {
      ok: false,
      fatal: `Dòng đầu tiên phải là tiêu đề và có các cột: ${missing.map((m) => `"${names[m]}"`).join(", ")}. Hãy tải file mẫu và dùng đúng tiêu đề.`,
    };
  }

  const cell = (r: readonly string[], c: Column) => (col[c] === -1 ? "" : (r[col[c]] ?? "").toString().trim());

  const dataRows = rows
    .map((r, i) => ({ r, row: i + 1 }))
    .slice(1)
    .filter(({ r }) => r.some((v) => (v ?? "").toString().trim() !== ""));

  if (dataRows.length === 0) return { ok: false, fatal: "File chưa có câu hỏi nào (chỉ có dòng tiêu đề)." };
  if (dataRows.length > MAX_IMPORT_ROWS) {
    return { ok: false, fatal: `File có ${dataRows.length} câu, nhiều hơn mức cho phép ${MAX_IMPORT_ROWS} câu mỗi lần. Hãy chia thành nhiều file.` };
  }

  const valid: ImportedQuestion[] = [];
  const errors: ImportRowError[] = [];
  const seen = new Map<string, number>();

  for (const { r, row } of dataRows) {
    const messages: string[] = [];
    const rawType = cell(r, "type");
    const type = normalizeType(rawType);
    if (!type) {
      errors.push({
        row,
        messages: [`Dạng "${rawType}" không nhận ra. Dùng CHON1 (chọn 1 đáp án), DUNGSAI (Đúng/Sai 4 ý) hoặc TRALOI (trả lời ngắn).`],
      });
      continue;
    }
    const level = normalizeLevel(cell(r, "level"));
    if (!level) messages.push(`Mức độ "${cell(r, "level")}" không nhận ra. Dùng Nhận biết, Thông hiểu, Vận dụng hoặc Vận dụng cao.`);

    const fd = new FormData();
    fd.set("subjectId", subjectId);
    fd.set("type", type);
    fd.set("content", cell(r, "content"));
    fd.set("level", level ?? "THONG_HIEU");
    fd.set("topic", cell(r, "topic"));
    fd.set("explanation", cell(r, "explanation"));

    const answer = cell(r, "answer");
    if (type === "SINGLE_CHOICE") {
      for (const l of ["A", "B", "C", "D"] as const) fd.set(`option_${l}`, cell(r, l));
      fd.set("correct", answer.toUpperCase().replace(/[.)\s]+$/, ""));
    } else if (type === "TRUE_FALSE") {
      (["a", "b", "c", "d"] as const).forEach((l, i) => fd.set(`tf_${l}`, cell(r, (["A", "B", "C", "D"] as const)[i])));
      const keyed = parseTrueFalseKey(answer);
      if (!keyed) {
        messages.push('Cột "Đáp án đúng" của câu Đúng/Sai phải có 4 giá trị theo thứ tự ý a, b, c, d, ví dụ ĐĐSĐ hoặc Đ,Đ,S,Đ.');
      } else {
        keyed.forEach((v, i) => fd.set(`tfCorrect_${"abcd"[i]}`, v ? "true" : "false"));
      }
    } else {
      fd.set("correctText", answer);
    }

    const parsed = parseQuestionForm(fd);
    if (!parsed.ok) {
      const seenMessages = new Set<string>();
      for (const [field, list] of Object.entries(parsed.errors)) {
        // Lỗi đáp án Đúng/Sai ở từng ý đã được gom thành một thông báo riêng ở trên.
        if (type === "TRUE_FALSE" && field.startsWith("tfCorrect_") && messages.some((m) => m.includes("Đúng/Sai"))) continue;
        for (const m of list) {
          const text = `${labelOf(field)}: ${m}`;
          if (!seenMessages.has(text)) {
            seenMessages.add(text);
            messages.push(text);
          }
        }
      }
    }

    if (detectDuplicates && messages.length === 0 && parsed.ok) {
      const k = duplicateKey(type, parsed.data.content);
      const first = seen.get(k);
      if (first !== undefined) messages.push(`Trùng với câu ở dòng ${first} (cùng dạng và cùng nội dung).`);
      else seen.set(k, row);
    }

    if (messages.length > 0) errors.push({ row, messages });
    else if (parsed.ok) valid.push({ row, data: parsed.data });
  }

  return { ok: true, valid, errors, totalRows: dataRows.length };
}

/** Các dòng mẫu trong file mẫu. Có test bảo đảm file mẫu luôn hợp lệ với chính bộ kiểm tra này. */
export const TEMPLATE_ROWS: string[][] = [
  ["CHON1", "Tập xác định của hàm số $y=\\sqrt{x-2}$ là", "Nhận biết", "Hàm số", "$(2;+\\infty)$", "$[2;+\\infty)$", "$(-\\infty;2]$", "$\\mathbb{R}$", "B", "Căn thức có nghĩa khi $x-2\\ge 0$."],
  ["CHON1", "Nghiệm của phương trình $2^x=8$ là", "Thông hiểu", "Mũ và logarit", "2", "3", "4", "8", "B", "Vì $8=2^3$."],
  ["DUNGSAI", "Cho hàm số $f(x)=x^2$. Xét các mệnh đề:", "Vận dụng", "Hàm số", "$f(2)=4$", "$f'(x)=2x$", "Hàm số đồng biến trên $\\mathbb{R}$", "$f(-1)=1$", "ĐĐSĐ", "Hàm số nghịch biến khi $x<0$."],
  ["DUNGSAI", "Cho cấp số cộng có $u_1=1$, $d=2$. Xét các mệnh đề:", "Thông hiểu", "Cấp số", "$u_2=3$", "$u_3=6$", "$u_5=9$", "Tổng 3 số hạng đầu bằng $9$", "ĐSĐĐ", ""],
  ["TRALOI", "Tính giá trị biểu thức $\\sqrt{49}+3^2$.", "Nhận biết", "Biểu thức", "", "", "", "", "16", "$7+9=16$."],
  ["TRALOI", "Tính $\\displaystyle\\int_0^2 x\\,dx$.", "Vận dụng", "Tích phân", "", "", "", "", "2", ""],
];

export const TEMPLATE_GUIDE: [string, string][] = [
  ["Dòng 1", "Là dòng tiêu đề, giữ nguyên. Mỗi dòng bên dưới là một câu hỏi."],
  ["Dạng", "CHON1 = chọn 1 đáp án; DUNGSAI = Đúng/Sai 4 ý; TRALOI = trả lời ngắn (đáp án là một số)."],
  ["Nội dung", "Nội dung câu hỏi. Công thức toán viết trong dấu đô la, ví dụ $x^2+1$."],
  ["Mức độ", "Nhận biết, Thông hiểu, Vận dụng hoặc Vận dụng cao. Bỏ trống thì lấy Thông hiểu."],
  ["Chuyên đề", "Không bắt buộc."],
  ["A / B / C / D", "Câu CHON1: bốn đáp án. Câu DUNGSAI: bốn ý a, b, c, d. Câu TRALOI: để trống."],
  ["Đáp án đúng", "CHON1: một chữ cái A, B, C hoặc D. DUNGSAI: 4 ký tự Đ/S theo thứ tự ý a, b, c, d (ví dụ ĐĐSĐ). TRALOI: một số (ví dụ 12 hoặc -3,5)."],
  ["Giải thích", "Không bắt buộc. Nếu bài giao có xáo trộn đáp án, đừng nhắc chữ cái A, B, C, D trong lời giải."],
  ["Lưu ý", `Tối đa ${MAX_IMPORT_ROWS} câu mỗi lần. Nếu có bất kỳ dòng nào sai thì KHÔNG câu nào được lưu, hệ thống báo rõ dòng nào sai gì để bạn sửa rồi tải lại. Câu trùng với câu đã có trong ngân hàng cũng được báo, nên tải lại cùng một file sẽ không tạo câu trùng.`],
];
