import { describe, expect, it } from "vitest";
import {
  duplicateKey,
  MAX_IMPORT_ROWS,
  normalizeLevel,
  normalizeType,
  parseImportRows,
  parseTrueFalseKey,
  TEMPLATE_HEADER,
  TEMPLATE_ROWS,
} from "./question-import";

describe("normalizeType", () => {
  it("nhận nhiều cách viết, bỏ dấu và hoa thường", () => {
    for (const s of ["CHON1", "chọn 1", "Chọn 1 đáp án", "Trắc nghiệm", " chon1 "]) expect(normalizeType(s), s).toBe("SINGLE_CHOICE");
    for (const s of ["DUNGSAI", "Đúng/Sai", "dung sai", "DS", "4 ý"]) expect(normalizeType(s), s).toBe("TRUE_FALSE");
    for (const s of ["TRALOI", "Trả lời ngắn", "tra loi ngan", "Số"]) expect(normalizeType(s), s).toBe("SHORT_ANSWER");
  });
  it("từ chối dạng lạ hoặc trống", () => {
    for (const s of ["", "tự luận", "essay", "???"]) expect(normalizeType(s), s).toBeNull();
  });
});

describe("normalizeLevel", () => {
  it("nhận 4 mức độ, trống thì mặc định Thông hiểu", () => {
    expect(normalizeLevel("Nhận biết")).toBe("NHAN_BIET");
    expect(normalizeLevel("NB")).toBe("NHAN_BIET");
    expect(normalizeLevel("thông hiểu")).toBe("THONG_HIEU");
    expect(normalizeLevel("Vận dụng")).toBe("VAN_DUNG");
    expect(normalizeLevel("VDC")).toBe("VAN_DUNG_CAO");
    expect(normalizeLevel("Vận dụng cao")).toBe("VAN_DUNG_CAO");
    expect(normalizeLevel("")).toBe("THONG_HIEU");
    expect(normalizeLevel("   ")).toBe("THONG_HIEU");
  });
  it("từ chối mức độ lạ", () => {
    expect(normalizeLevel("khó")).toBeNull();
    expect(normalizeLevel("5")).toBeNull();
  });
});

describe("parseTrueFalseKey", () => {
  it("nhận các cách ghi 4 giá trị", () => {
    const want = [true, true, false, true];
    for (const s of ["ĐĐSĐ", "DDSD", "đđsđ", "Đ,Đ,S,Đ", "Đ Đ S Đ", "Đúng Đúng Sai Đúng", "T T F T", "true,true,false,true", "1101"]) {
      expect(parseTrueFalseKey(s), s).toEqual(want);
    }
  });
  it("từ chối sai số lượng hoặc ký tự lạ", () => {
    for (const s of ["", "ĐĐS", "ĐĐSĐĐ", "ĐĐSX", "abcd", "Đ,Đ,S", "xyz"]) expect(parseTrueFalseKey(s), s).toBeNull();
  });
});

describe("file mẫu", () => {
  it("TEMPLATE_ROWS luôn hợp lệ với chính bộ kiểm tra (mẫu phát cho giáo viên không bao giờ sai)", () => {
    const r = parseImportRows([TEMPLATE_HEADER, ...TEMPLATE_ROWS], "subj");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.errors).toEqual([]);
      expect(r.valid).toHaveLength(TEMPLATE_ROWS.length);
      expect(new Set(r.valid.map((v) => v.data.type))).toEqual(new Set(["SINGLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"]));
    }
  });
});

const H = TEMPLATE_HEADER;
const ok = ["CHON1", "Câu 1?", "Nhận biết", "Hàm số", "a", "b", "c", "d", "B", "vì b"];
const run = (...rows: string[][]) => parseImportRows([H, ...rows], "subj");

describe("parseImportRows: dòng hợp lệ", () => {
  it("chuyển đúng sang dữ liệu câu hỏi", () => {
    const r = run(ok);
    expect(r.ok && r.valid[0].data).toMatchObject({
      type: "SINGLE_CHOICE",
      subjectId: "subj",
      content: "Câu 1?",
      level: "NHAN_BIET",
      topic: "Hàm số",
      explanation: "vì b",
    });
    if (r.ok) expect(r.valid[0].data.options.filter((o) => o.isCorrect).map((o) => o.label)).toEqual(["B"]);
  });
  it("đáp án CHON1 chấp nhận chữ thường và dấu chấm: 'b.'", () => {
    const r = run([...ok.slice(0, 8), "b."]);
    expect(r.ok && r.errors).toEqual([]);
  });
  it("câu Đúng/Sai lưu đúng/sai từng ý", () => {
    const r = run(["DUNGSAI", "Xét:", "", "", "ý a", "ý b", "ý c", "ý d", "ĐĐSĐ", ""]);
    if (!r.ok) throw new Error(r.fatal);
    expect(r.valid[0].data.options.map((o) => [o.label, o.isCorrect])).toEqual([["a", true], ["b", true], ["c", false], ["d", true]]);
    expect(r.valid[0].data.level).toBe("THONG_HIEU"); // trống -> mặc định
  });
  it("câu trả lời ngắn chuẩn hóa dấu phẩy", () => {
    const r = run(["TRALOI", "Tính", "", "", "", "", "", "", "-3,5", ""]);
    expect(r.ok && r.valid[0].data.correctText).toBe("-3.5");
  });
  it("số dòng báo theo dòng trong file Excel (tiêu đề là dòng 1), bỏ qua dòng trống", () => {
    const r = parseImportRows([H, ok, ["", "", "", "", "", "", "", "", "", ""], [...ok.slice(0, 1), "Câu 2?", ...ok.slice(2)]], "subj");
    if (!r.ok) throw new Error(r.fatal);
    expect(r.valid.map((v) => v.row)).toEqual([2, 4]);
    expect(r.totalRows).toBe(2);
  });
  it("đổi thứ tự cột vẫn đọc đúng nhờ tên tiêu đề", () => {
    const reordered = [["Đáp án đúng", "Nội dung", "Dạng", "A", "B", "C", "D"], ["C", "Câu đảo cột?", "CHON1", "1", "2", "3", "4"]];
    const r = parseImportRows(reordered, "subj");
    if (!r.ok) throw new Error(r.fatal);
    expect(r.errors).toEqual([]);
    expect(r.valid[0].data.options.find((o) => o.isCorrect)?.content).toBe("3");
  });
});

describe("parseImportRows: lỗi từng dòng", () => {
  it("dạng lạ", () => {
    const r = run(["tự luận", "Câu?", "", "", "", "", "", "", "x", ""]);
    expect(r.ok && r.errors[0]).toMatchObject({ row: 2 });
    expect(r.ok && r.errors[0].messages[0]).toContain("không nhận ra");
  });
  it("thiếu nội dung và thiếu đáp án: nói rõ cột nào", () => {
    const r = run(["CHON1", "", "", "", "a", "", "c", "d", "B", ""]);
    if (!r.ok) throw new Error(r.fatal);
    const text = r.errors[0].messages.join(" | ");
    expect(text).toContain("Nội dung");
    expect(text).toContain("Cột B");
    expect(r.valid).toHaveLength(0);
  });
  it("đáp án đúng CHON1 sai chữ cái", () => {
    const r = run([...ok.slice(0, 8), "E", ""]);
    expect(r.ok && r.errors[0].messages.join(" ")).toContain("Đáp án đúng");
  });
  it("đáp án Đúng/Sai không đủ 4 giá trị: một thông báo gọn, có ví dụ", () => {
    const r = run(["DUNGSAI", "Xét:", "", "", "a", "b", "c", "d", "ĐĐ", ""]);
    if (!r.ok) throw new Error(r.fatal);
    expect(r.errors[0].messages).toHaveLength(1);
    expect(r.errors[0].messages[0]).toContain("ĐĐSĐ");
  });
  it("trả lời ngắn không phải số", () => {
    const r = run(["TRALOI", "Tính", "", "", "", "", "", "", "abc", ""]);
    expect(r.ok && r.errors[0].messages.join(" ")).toContain("phải là một số");
  });
  it("mức độ lạ", () => {
    const r = run([ok[0], ok[1], "siêu khó", ...ok.slice(3)]);
    expect(r.ok && r.errors[0].messages.join(" ")).toContain("Mức độ");
  });
  it("gom lỗi của nhiều dòng, mỗi dòng đúng số dòng, dòng đúng vẫn được giữ", () => {
    const r = run(ok, ["CHON1", "", "", "", "a", "b", "c", "d", "A", ""], [...ok.slice(0, 1), "Câu 3?", ...ok.slice(2)]);
    if (!r.ok) throw new Error(r.fatal);
    expect(r.errors.map((e) => e.row)).toEqual([3]);
    expect(r.valid.map((v) => v.row)).toEqual([2, 4]);
  });
  it("câu trùng trong cùng file: báo dòng đầu tiên, không phân biệt hoa thường hay khoảng trắng thừa", () => {
    const r = run(ok, [ok[0], "  CÂU   1?  ", ...ok.slice(2)]);
    if (!r.ok) throw new Error(r.fatal);
    expect(r.errors).toEqual([{ row: 3, messages: ["Trùng với câu ở dòng 2 (cùng dạng và cùng nội dung)."] }]);
  });
  it("tắt kiểm trùng (nhập Word/PDF tự kiểm theo cả phương án): hai câu cùng nội dung đều hợp lệ", () => {
    const r = parseImportRows([H, ok, ok], "subj", { detectDuplicates: false });
    expect(r.ok && r.errors).toEqual([]);
    expect(r.ok && r.valid.length).toBe(2);
  });
  it("cùng nội dung nhưng khác dạng thì không phải trùng", () => {
    const r = run(ok, ["TRALOI", "Câu 1?", "", "", "", "", "", "", "5", ""]);
    expect(r.ok && r.errors).toEqual([]);
  });
  it("nội dung quá dài bị báo, công thức độc không làm hỏng việc đọc", () => {
    const r = run([ok[0], "x".repeat(5001), ...ok.slice(2)], [ok[0], '=HYPERLINK("http://xau.example")', ...ok.slice(2)]);
    if (!r.ok) throw new Error(r.fatal);
    expect(r.errors.map((e) => e.row)).toEqual([2]);
    // nội dung bắt đầu bằng "=" vẫn chỉ là chữ thường (cột này chỉ lưu vào CSDL và hiển thị đã thoát ký tự)
    expect(r.valid[0].data.content).toBe('=HYPERLINK("http://xau.example")');
  });
});

describe("parseImportRows: lỗi cả file", () => {
  it("file trống hoặc chỉ có tiêu đề", () => {
    expect(parseImportRows([], "s")).toMatchObject({ ok: false });
    expect(parseImportRows([H], "s")).toMatchObject({ ok: false });
    expect(parseImportRows([H, ["", "", "", "", "", "", "", "", "", ""]], "s")).toMatchObject({ ok: false });
  });
  it("thiếu cột bắt buộc: nói rõ cột nào và gợi ý dùng file mẫu", () => {
    const r = parseImportRows([["Nội dung", "A", "B"], ["x", "1", "2"]], "s");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.fatal).toContain('"Dạng"');
      expect(r.fatal).toContain('"Đáp án đúng"');
      expect(r.fatal).toContain("file mẫu");
    }
  });
  it("quá số câu cho phép", () => {
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => [ok[0], `Câu ${i}`, ...ok.slice(2)]);
    const r = parseImportRows([H, ...many], "s");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fatal).toContain(String(MAX_IMPORT_ROWS));
  });
  it("đúng bằng giới hạn thì vẫn nhận", () => {
    const many = Array.from({ length: MAX_IMPORT_ROWS }, (_, i) => [ok[0], `Câu ${i}`, ...ok.slice(2)]);
    expect(parseImportRows([H, ...many], "s").ok).toBe(true);
  });
});

describe("duplicateKey", () => {
  it("chuẩn hóa hoa thường và khoảng trắng", () => {
    expect(duplicateKey("TRUE_FALSE", "  Xét   CÁC mệnh đề ")).toBe(duplicateKey("TRUE_FALSE", "xét các mệnh đề"));
    expect(duplicateKey("TRUE_FALSE", "a")).not.toBe(duplicateKey("SINGLE_CHOICE", "a"));
  });
});
