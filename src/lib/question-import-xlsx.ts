import ExcelJS from "exceljs";
import { MAX_IMPORT_ROWS, TEMPLATE_GUIDE, TEMPLATE_HEADER, TEMPLATE_ROWS } from "@/lib/question-import";

const READ_COLUMNS = 12;

/**
 * Đọc sheet đầu tiên của file .xlsx thành mảng các dòng chữ. Chỉ lấy GIÁ TRỊ hiển thị của ô,
 * không bao giờ chạy công thức hay mở liên kết trong file.
 * Phải kiểm tra `isSafeZip` trước khi gọi hàm này.
 */
export async function readQuestionSheet(bytes: Uint8Array): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  // Chỉ đọc đến mức đủ để biết "quá nhiều câu", không quét hàng triệu dòng trống.
  const last = Math.min(ws.rowCount, MAX_IMPORT_ROWS + 100);
  const rows: string[][] = [];
  for (let r = 1; r <= last; r++) {
    const row = ws.getRow(r);
    const cells: string[] = [];
    for (let c = 1; c <= READ_COLUMNS; c++) cells.push(String(row.getCell(c).text ?? "").trim());
    rows.push(cells);
  }
  return rows;
}

/** File Excel mẫu: sheet "Câu hỏi" có tiêu đề và 6 dòng ví dụ, sheet "Hướng dẫn" giải thích từng cột. */
export async function buildTemplateWorkbook(): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Luyện thi THPT";

  const ws = wb.addWorksheet("Câu hỏi");
  const header = ws.addRow(TEMPLATE_HEADER);
  header.font = { bold: true };
  header.alignment = { vertical: "middle", wrapText: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
  for (const row of TEMPLATE_ROWS) ws.addRow(row);
  [10, 48, 14, 16, 22, 22, 22, 22, 14, 40].forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  ws.views = [{ state: "frozen", ySplit: 1 }];

  const guide = wb.addWorksheet("Hướng dẫn");
  guide.getColumn(1).width = 18;
  guide.getColumn(2).width = 110;
  for (const [name, text] of TEMPLATE_GUIDE) {
    const row = guide.addRow([name, text]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  }

  return new Uint8Array(await wb.xlsx.writeBuffer());
}
