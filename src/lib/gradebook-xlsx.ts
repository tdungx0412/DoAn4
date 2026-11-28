import ExcelJS from "exceljs";
import type { ClassGradebook, ClassAssignmentColumn, GradebookRow, HistogramBin, QuestionStat, ScoreSummary } from "@/lib/stats";
import { safeCell } from "@/lib/spreadsheet";

// Mọi chữ do người dùng nhập (tên học sinh, tên lớp, tên đề, nội dung câu hỏi) đều đi qua safeCell()
// để không thể biến thành công thức khi giáo viên mở file.

const STATE_LABEL = { SUBMITTED: "Đã nộp", IN_PROGRESS: "Đang làm", NOT_STARTED: "Chưa làm" } as const;
const TYPE_LABEL = { SINGLE_CHOICE: "Chọn 1 đáp án", TRUE_FALSE: "Đúng/Sai (4 ý)", SHORT_ANSWER: "Trả lời ngắn" } as const;
const SCORE_FORMAT = "0.00";

export type AssignmentSheetData = {
  assignment: { title: string; subjectName: string; className: string | null; code: string; maxAttempts: number; questionCount: number };
  rows: GradebookRow[];
  counts: { total: number; submitted: number; inProgress: number; notStarted: number; submittedAttempts: number };
  summary: ScoreSummary;
  histogram: HistogramBin[];
  questions: { position: number; points: number; type: keyof typeof TYPE_LABEL; content: string; stat: QuestionStat }[];
};

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true };
  row.alignment = { vertical: "middle", wrapText: true };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
}

async function toBuffer(workbook: ExcelJS.Workbook): Promise<Uint8Array> {
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}

/** File Excel của một bài giao: bảng điểm, tổng hợp, thống kê câu hỏi. */
export async function buildAssignmentWorkbook(data: AssignmentSheetData): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Luyện thi THPT";

  // --- Bảng điểm ---
  const ws = wb.addWorksheet("Bảng điểm");
  const attemptCols: string[] = [];
  for (let n = 1; n <= data.assignment.maxAttempts; n++) attemptCols.push(`Lần ${n} (điểm)`, `Lần ${n} (phút)`);
  const header = ws.addRow(["STT", "Họ và tên", "Email", "Trạng thái", "Điểm cao nhất", "Số lần làm", ...attemptCols, "Số lần rời tab"]);
  styleHeader(header);

  data.rows.forEach((r, i) => {
    const attemptCells: (number | null)[] = [];
    for (let n = 1; n <= data.assignment.maxAttempts; n++) {
      const a = r.attempts.find((x) => x.attemptNo === n);
      attemptCells.push(a && a.status === "SUBMITTED" ? a.score : null, a && a.status === "SUBMITTED" ? a.minutes : null);
    }
    const tabLeaves = r.attempts.reduce((s, a) => s + a.tabLeaveCount, 0);
    ws.addRow([i + 1, safeCell(r.student.name), safeCell(r.student.email), STATE_LABEL[r.state], r.best, r.attempts.length, ...attemptCells, tabLeaves]);
  });
  ws.getColumn(2).width = 28;
  ws.getColumn(3).width = 30;
  ws.getColumn(4).width = 12;
  ws.getColumn(5).width = 14;
  for (let c = 5; c <= 6 + attemptCols.length; c++) {
    // cột điểm hiển thị 2 chữ số thập phân
    if (c === 5 || (c > 6 && (c - 7) % 2 === 0)) ws.getColumn(c).numFmt = SCORE_FORMAT;
  }
  ws.views = [{ state: "frozen", ySplit: 1, xSplit: 2 }];

  // --- Tổng hợp ---
  const sum = wb.addWorksheet("Tổng hợp");
  const info: [string, string | number | null][] = [
    ["Đề thi", safeCell(data.assignment.title)],
    ["Môn", safeCell(data.assignment.subjectName)],
    ["Giao cho", data.assignment.className ? safeCell(`Lớp ${data.assignment.className}`) : "Mở cho mọi người có mã"],
    ["Mã bài giao", data.assignment.code],
    ["Số câu", data.assignment.questionCount],
    ["Số học sinh", data.counts.total],
    ["Đã nộp", data.counts.submitted],
    ["Đang làm", data.counts.inProgress],
    ["Chưa làm", data.counts.notStarted],
    ["Số lượt đã nộp", data.counts.submittedAttempts],
    ["Điểm trung bình (theo điểm cao nhất)", data.summary.average],
    ["Điểm cao nhất", data.summary.max],
    ["Điểm thấp nhất", data.summary.min],
  ];
  for (const [label, value] of info) sum.addRow([label, value]);
  sum.getColumn(1).width = 38;
  sum.getColumn(1).font = { bold: true };
  sum.getColumn(2).width = 30;
  sum.addRow([]);
  styleHeader(sum.addRow(["Khoảng điểm", "Số học sinh"]));
  for (const b of data.histogram) sum.addRow([b.label, b.count]);

  // --- Thống kê câu hỏi ---
  const qs = wb.addWorksheet("Thống kê câu hỏi");
  styleHeader(qs.addRow(["Câu", "Dạng", "Nội dung", "Điểm", "Số lượt", "Đúng", "Một phần", "Sai", "Chưa làm", "Tỉ lệ đúng"]));
  for (const q of data.questions) {
    const row = qs.addRow([
      q.position,
      TYPE_LABEL[q.type],
      safeCell(q.content.length > 200 ? `${q.content.slice(0, 200)}…` : q.content),
      q.points,
      q.stat.totalAttempts,
      q.stat.correct,
      q.stat.partial,
      q.stat.wrong,
      q.stat.unanswered,
      q.stat.correctRate,
    ]);
    row.getCell(10).numFmt = "0%";
  }
  qs.getColumn(3).width = 60;
  qs.getColumn(2).width = 16;

  return toBuffer(wb);
}

/** File Excel bảng điểm cả lớp: mỗi dòng một học sinh, mỗi cột một bài giao. */
export async function buildClassWorkbook(
  className: string,
  assignments: readonly ClassAssignmentColumn[],
  book: ClassGradebook,
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Luyện thi THPT";
  const ws = wb.addWorksheet("Bảng điểm lớp");

  ws.addRow([safeCell(`Bảng điểm lớp ${className}`)]).font = { bold: true, size: 14 };
  styleHeader(ws.addRow(["STT", "Họ và tên", "Email", ...assignments.map((a) => safeCell(a.title)), "Điểm trung bình", "Số bài đã làm"]));

  book.rows.forEach((r, i) => {
    ws.addRow([i + 1, safeCell(r.student.name), safeCell(r.student.email), ...r.cells, r.average, `${r.doneCount}/${assignments.length}`]);
  });
  const avg = ws.addRow(["", "Trung bình từng bài", "", ...book.columnAverages, "", ""]);
  avg.font = { bold: true };

  ws.getColumn(2).width = 28;
  ws.getColumn(3).width = 30;
  for (let c = 4; c <= 3 + assignments.length + 1; c++) ws.getColumn(c).numFmt = SCORE_FORMAT;
  ws.views = [{ state: "frozen", ySplit: 2, xSplit: 2 }];

  return toBuffer(wb);
}
