import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildAssignmentWorkbook, buildClassWorkbook, type AssignmentSheetData } from "./gradebook-xlsx";
import { filenameSlug, safeCell } from "./spreadsheet";
import { buildClassGradebook, scoreHistogram } from "./stats";

describe("safeCell (chống công thức độc)", () => {
  it("thêm dấu nháy đơn vào mọi ô bắt đầu bằng ký tự có thể thành công thức", () => {
    for (const bad of [
      '=HYPERLINK("http://xau.example","bấm vào")',
      "=1+1",
      "+84901234567",
      "-2+3",
      "@SUM(A1:A9)",
      "\t=cmd",
      "\r=cmd",
      "=cmd|' /C calc'!A0",
    ]) {
      expect(safeCell(bad), bad).toBe(`'${bad.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")}`);
    }
  });
  it("giữ nguyên chữ bình thường, kể cả tiếng Việt và dấu ở giữa", () => {
    for (const ok of ["Nguyễn Văn An", "an@gmail.com", "Lớp 12A1 - Toán", "Điểm = 10", "1+1=2", ""]) {
      expect(safeCell(ok)).toBe(ok);
    }
  });
  it("loại ký tự điều khiển không hợp lệ trong XML, chấp nhận null", () => {
    expect(safeCell("An\u0000\u0001Binh")).toBe("AnBinh");
    expect(safeCell(null)).toBe("");
    expect(safeCell(undefined)).toBe("");
  });
});

describe("filenameSlug", () => {
  it("bỏ dấu tiếng Việt, chỉ giữ chữ thường, số, gạch ngang", () => {
    expect(filenameSlug("Toán – Đề thử số 1")).toBe("toan-de-thu-so-1");
    expect(filenameSlug("Đường Đại Học")).toBe("duong-dai-hoc");
  });
  it("không cho ký tự nguy hiểm trong tên file (đường dẫn, dấu nháy, xuống dòng)", () => {
    const slug = filenameSlug('../../etc/passwd"\r\nX-Evil: 1');
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(slug).not.toContain("..");
  });
  it("tên rỗng hoặc toàn ký tự lạ thì dùng tên dự phòng, giới hạn độ dài", () => {
    expect(filenameSlug("???")).toBe("bang-diem");
    expect(filenameSlug("", "x")).toBe("x");
    expect(filenameSlug("a".repeat(200)).length).toBeLessThanOrEqual(40);
  });
});

async function read(bytes: Uint8Array) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  return wb;
}

const attempt = (over: object) => ({
  id: "x",
  studentId: "s",
  attemptNo: 1,
  status: "SUBMITTED" as const,
  score: 8.5,
  startedAt: new Date("2026-12-01T00:00:00Z"),
  submittedAt: new Date("2026-12-01T00:20:00Z"),
  deadlineAt: new Date("2026-12-01T00:45:00Z"),
  tabLeaveCount: 2,
  minutes: 20,
  ...over,
});

const evilName = '=HYPERLINK("http://xau.example","bấm")';

const data: AssignmentSheetData = {
  assignment: { title: "=EVIL() đề", subjectName: "Toán", className: "+12A1", code: "ABC234", maxAttempts: 2, questionCount: 1 },
  rows: [
    {
      student: { id: "s1", name: evilName, email: "-x@y.vn" },
      attempts: [attempt({ attemptNo: 1, score: 4 }), attempt({ id: "y", attemptNo: 2, score: 9.5, minutes: 31, tabLeaveCount: 1 })],
      best: 9.5,
      state: "SUBMITTED",
    },
    { student: { id: "s2", name: "Trần Bình", email: "b@y.vn" }, attempts: [], best: null, state: "NOT_STARTED" },
  ],
  counts: { total: 2, submitted: 1, inProgress: 0, notStarted: 1, submittedAttempts: 2 },
  summary: { count: 1, average: 9.5, max: 9.5, min: 9.5 },
  histogram: scoreHistogram([9.5]),
  questions: [
    {
      position: 1,
      points: 10,
      type: "SINGLE_CHOICE",
      content: "@SUM(1) câu hỏi",
      stat: { questionId: "q", totalAttempts: 2, correct: 1, partial: 0, wrong: 1, unanswered: 0, correctRate: 0.5, optionCounts: [], statementRates: [], commonWrong: [] },
    },
  ],
};

describe("buildAssignmentWorkbook", () => {
  it("có đủ 3 sheet và dòng tiêu đề", async () => {
    const wb = await read(await buildAssignmentWorkbook(data));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Bảng điểm", "Tổng hợp", "Thống kê câu hỏi"]);
    const header = wb.getWorksheet("Bảng điểm")!.getRow(1).values as unknown[];
    expect(header).toContain("Họ và tên");
    expect(header).toContain("Lần 2 (điểm)");
  });
  it("điểm là SỐ (không phải chữ), học sinh chưa làm để trống", async () => {
    const ws = (await read(await buildAssignmentWorkbook(data))).getWorksheet("Bảng điểm")!;
    const r = ws.getRow(2);
    expect(r.getCell(5).value).toBe(9.5); // điểm cao nhất
    expect(r.getCell(7).value).toBe(4); // lần 1 (điểm)
    expect(r.getCell(9).value).toBe(9.5); // lần 2 (điểm)
    expect(r.getCell(10).value).toBe(31); // lần 2 (phút)
    expect(r.getCell(11).value).toBe(3); // tổng rời tab = 2 + 1
    const empty = ws.getRow(3);
    expect(empty.getCell(5).value).toBeNull();
    expect(empty.getCell(4).value).toBe("Chưa làm");
  });
  it("tên học sinh, email, tên đề, tên lớp, nội dung câu hỏi độc hại bị vô hiệu hóa thành chữ thường", async () => {
    const wb = await read(await buildAssignmentWorkbook(data));
    const ws = wb.getWorksheet("Bảng điểm")!;
    const name = ws.getRow(2).getCell(2).value;
    const email = ws.getRow(2).getCell(3).value;
    // phải là chuỗi (không phải đối tượng công thức { formula } hay siêu liên kết) và có dấu nháy chặn công thức
    expect(typeof name).toBe("string");
    expect(name).toBe(`'${evilName}`);
    expect(email).toBe("'-x@y.vn");

    const info = wb.getWorksheet("Tổng hợp")!;
    expect(info.getRow(1).getCell(2).value).toBe("'=EVIL() đề");
    expect(info.getRow(3).getCell(2).value).toBe("Lớp +12A1"); // bắt đầu bằng chữ "L" nên không cần dấu nháy

    const q = wb.getWorksheet("Thống kê câu hỏi")!;
    expect(q.getRow(2).getCell(3).value).toBe("'@SUM(1) câu hỏi");
    expect(q.getRow(2).getCell(10).value).toBe(0.5);

    // không ô nào trong cả file là công thức hay siêu liên kết
    for (const sheet of wb.worksheets) {
      sheet.eachRow((row) =>
        row.eachCell((cell) => {
          const v = cell.value;
          expect(typeof v === "object" && v !== null && ("formula" in v || "hyperlink" in v || "sharedFormula" in v)).toBe(false);
        }),
      );
    }
  });
  it("ghi được cả khi tên chứa ký tự điều khiển không hợp lệ trong XML", async () => {
    const bytes = await buildAssignmentWorkbook({ ...data, rows: [{ ...data.rows[0], student: { id: "z", name: "An\u0000\u0001", email: "a@b.c" } }] });
    const ws = (await read(bytes)).getWorksheet("Bảng điểm")!;
    expect(ws.getRow(2).getCell(2).value).toBe("An");
  });
});

describe("buildClassGradebook và file Excel của lớp", () => {
  const students = [
    { id: "1", name: "Trần Bình", email: "b@x" },
    { id: "2", name: "Nguyễn An", email: "a@x" },
    { id: "3", name: "Lê Chi", email: "c@x" },
  ];
  const columns = [
    { id: "A", title: "Bài 1" },
    { id: "B", title: "=Bài 2" },
  ];
  const attempts = [
    { assignmentId: "A", studentId: "1", score: 6, status: "SUBMITTED" as const },
    { assignmentId: "A", studentId: "1", score: 8, status: "SUBMITTED" as const },
    { assignmentId: "B", studentId: "1", score: 4, status: "SUBMITTED" as const },
    { assignmentId: "A", studentId: "2", score: 10, status: "SUBMITTED" as const },
    { assignmentId: "A", studentId: "3", score: null, status: "IN_PROGRESS" as const },
  ];

  it("mỗi dòng một học sinh theo thứ tự tên, mỗi cột một bài giao, lấy điểm cao nhất", () => {
    const book = buildClassGradebook(students, columns, attempts);
    expect(book.rows.map((r) => r.student.name)).toEqual(["Nguyễn An", "Trần Bình", "Lê Chi"]);
    expect(book.rows[1].cells).toEqual([8, 4]);
    expect(book.rows[1].average).toBe(6);
    expect(book.rows[1].doneCount).toBe(2);
  });
  it("bài chưa làm hoặc đang làm là null và KHÔNG tính là 0 vào trung bình", () => {
    const book = buildClassGradebook(students, columns, attempts);
    expect(book.rows[0].cells).toEqual([10, null]);
    expect(book.rows[0].average).toBe(10);
    expect(book.rows[2].cells).toEqual([null, null]);
    expect(book.rows[2].average).toBeNull();
    expect(book.rows[2].doneCount).toBe(0);
  });
  it("điểm trung bình từng cột chỉ tính những người đã làm", () => {
    expect(buildClassGradebook(students, columns, attempts).columnAverages).toEqual([9, 4]);
  });
  it("lớp không có học sinh hoặc bài giao thì không lỗi", () => {
    expect(buildClassGradebook([], [], [])).toEqual({ rows: [], columnAverages: [] });
  });
  it("file Excel của lớp: số là số, tên bài giao độc hại bị vô hiệu hóa", async () => {
    const book = buildClassGradebook(students, columns, attempts);
    const ws = (await read(await buildClassWorkbook("12A1", columns, book))).getWorksheet("Bảng điểm lớp")!;
    const header = ws.getRow(2).values as unknown[];
    expect(header).toContain("Bài 1");
    expect(header).toContain("'=Bài 2");
    expect(ws.getRow(4).getCell(4).value).toBe(8); // Trần Bình, bài 1
    expect(ws.getRow(4).getCell(6).value).toBe(6); // trung bình
    expect(ws.getRow(4).getCell(7).value).toBe("2/2");
    expect(ws.getRow(5).getCell(4).value).toBeNull(); // Lê Chi chưa làm
  });
});
