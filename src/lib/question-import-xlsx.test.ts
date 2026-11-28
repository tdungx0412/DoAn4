import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseImportRows, TEMPLATE_HEADER, TEMPLATE_ROWS } from "./question-import";
import { buildTemplateWorkbook, readQuestionSheet } from "./question-import-xlsx";
import { isSafeZip } from "./zip-safety";

async function toBytes(wb: ExcelJS.Workbook) {
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

describe("file Excel mẫu (vòng khứ hồi)", () => {
  it("là file zip an toàn, đọc lại được, và hợp lệ hoàn toàn khi nhập", async () => {
    const bytes = await buildTemplateWorkbook();
    expect(isSafeZip(bytes)).toBe(true);

    const rows = await readQuestionSheet(bytes);
    expect(rows[0].slice(0, TEMPLATE_HEADER.length)).toEqual(TEMPLATE_HEADER);
    const parsed = parseImportRows(rows, "subj");
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.errors).toEqual([]);
      expect(parsed.valid).toHaveLength(TEMPLATE_ROWS.length);
    }
  });

  it("có sheet hướng dẫn riêng và chỉ đọc sheet đầu tiên", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildTemplateWorkbook()).buffer as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Câu hỏi", "Hướng dẫn"]);
  });
});

describe("readQuestionSheet", () => {
  it("đọc giá trị của ô công thức chứ không chạy công thức nguy hiểm, ô số thành chữ", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("S");
    ws.addRow(["Dạng", "Nội dung", "Đáp án đúng"]);
    ws.addRow(["TRALOI", { formula: "1+1", result: 2 }, 16]);
    ws.addRow(["TRALOI", { text: "liên kết", hyperlink: "http://xau.example" }, "3,5"]);
    const rows = await readQuestionSheet(await toBytes(wb));
    expect(rows[1].slice(0, 3)).toEqual(["TRALOI", "2", "16"]);
    expect(rows[2].slice(0, 3)).toEqual(["TRALOI", "liên kết", "3,5"]);
  });

  it("file không có sheet hoặc sheet rỗng thì trả mảng rỗng/ít dòng, không ném lỗi", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Trống");
    const rows = await readQuestionSheet(await toBytes(wb));
    expect(rows.length).toBe(0);
  });

  it("file Excel thật đi qua bộ kiểm tra: dòng sai được báo đúng số dòng", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Câu hỏi");
    ws.addRow(TEMPLATE_HEADER);
    ws.addRow(["CHON1", "Hợp lệ?", "", "", "a", "b", "c", "d", "A", ""]);
    ws.addRow(["CHON1", "Thiếu đáp án?", "", "", "a", "", "c", "d", "A", ""]);
    const parsed = parseImportRows(await readQuestionSheet(await toBytes(wb)), "subj");
    if (!parsed.ok) throw new Error(parsed.fatal);
    expect(parsed.valid.map((v) => v.row)).toEqual([2]);
    expect(parsed.errors.map((e) => e.row)).toEqual([3]);
  });
});
