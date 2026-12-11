import { describe, expect, it } from "vitest";
import { parseDocumentXml } from "./docx-xml";
import { flagLevel, type DocFlag } from "./types";

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const doc = (body: string) => `<?xml version="1.0"?><w:document ${NS}><w:body>${body}</w:body></w:document>`;
const run = (text: string, rPr = "") => `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const para = (...runs: string[]) => `<w:p>${runs.join("")}</w:p>`;

describe("parseDocumentXml", () => {
  it("đọc chữ và gộp các run trong một đoạn", () => {
    const [p] = parseDocumentXml(doc(para(run("Câu 1 "), run("Nội dung"))));
    expect(p.text).toBe("Câu 1 Nội dung");
    expect(p.runs).toHaveLength(2);
  });

  it("đọc định dạng của run", () => {
    const [p] = parseDocumentXml(
      doc(
        para(
          run("đậm", "<w:b/>"),
          run("gạch", '<w:u w:val="single"/>'),
          run("đỏ", '<w:color w:val="FF0000"/>'),
          run("vàng", '<w:highlight w:val="yellow"/>'),
          run("nền", '<w:shd w:val="clear" w:color="auto" w:fill="FFFF00"/>'),
        ),
      ),
    );
    expect(p.runs.map((r) => r.marks)).toEqual([
      { bold: true, underline: false, color: null, highlight: null, shading: null },
      { bold: false, underline: true, color: null, highlight: null, shading: null },
      { bold: false, underline: false, color: "FF0000", highlight: null, shading: null },
      { bold: false, underline: false, color: null, highlight: "yellow", shading: null },
      { bold: false, underline: false, color: null, highlight: null, shading: "FFFF00" },
    ]);
  });

  it("bỏ các giá trị định dạng 'không có': gạch chân none, màu đen/auto, đậm false, nền trắng", () => {
    const [p] = parseDocumentXml(
      doc(
        para(
          run(
            "thường",
            '<w:b w:val="0"/><w:u w:val="none"/><w:color w:val="000000"/><w:highlight w:val="none"/><w:shd w:val="clear" w:fill="FFFFFF"/>',
          ),
          run("auto", '<w:color w:val="auto"/><w:shd w:val="clear" w:fill="auto"/>'),
        ),
      ),
    );
    for (const r of p.runs) expect(r.marks).toEqual({ bold: false, underline: false, color: null, highlight: null, shading: null });
  });

  it("giải mã ký tự đặc biệt XML", () => {
    const [p] = parseDocumentXml(doc(para(run("A &amp; B &lt; 3 &gt; 1 &quot;x&quot; &apos;y&apos; &#7843;"))));
    expect(p.text).toBe(`A & B < 3 > 1 "x" 'y' ả`);
  });

  it("tab và xuống dòng trong đoạn thành dấu cách", () => {
    const [p] = parseDocumentXml(doc(para(`<w:r><w:t>A</w:t><w:tab/><w:t>Học</w:t><w:br/><w:t>thuyết</w:t></w:r>`)));
    expect(p.text).toBe("A Học thuyết");
  });

  it("mỗi ô bảng là một đoạn riêng", () => {
    const table = `<w:tbl><w:tr><w:tc>${para(run("1"))}</w:tc><w:tc>${para(run("B"))}</w:tc></w:tr></w:tbl>`;
    expect(parseDocumentXml(doc(table)).map((p) => p.text)).toEqual(["1", "B"]);
  });

  it("đánh dấu đoạn có công thức Word và hình ảnh", () => {
    const paras = parseDocumentXml(
      doc(
        para(run("Tính "), `<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>`) +
          para(run("Hình: "), `<w:r><w:drawing><wp:inline/></w:drawing></w:r>`) +
          para(run("Thường")),
      ),
    );
    expect(paras.map((p) => [p.hasMath, p.hasImage])).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
  });

  it("bỏ đoạn rỗng hoặc chỉ có khoảng trắng", () => {
    expect(parseDocumentXml(doc(para() + para(run("   ")) + para(run("Có chữ")))).map((p) => p.text)).toEqual(["Có chữ"]);
  });
});

describe("flagLevel", () => {
  it("phân loại đủ các cờ", () => {
    const expected: Record<DocFlag, string> = {
      no_answer: "red",
      answer_conflict: "red",
      missing_options: "block",
      unsupported_type: "block",
      too_long: "block",
      layout_fixed: "yellow",
      has_math: "yellow",
      has_image: "yellow",
      has_dollar: "yellow",
      duplicate_bank: "duplicate",
      duplicate_file: "duplicate",
    };
    for (const [flag, level] of Object.entries(expected)) expect(flagLevel(flag as DocFlag)).toBe(level);
  });
});

describe("parseDocumentXml với file cố ý gây chậm", () => {
  // Thẻ mở không có thẻ đóng: biểu thức chính quy lười quét lại tới cuối chuỗi ở mỗi vị trí → thời gian bình phương.
  it.each([
    ["<w:p> không đóng", "<w:p>".repeat(60_000)],
    ["<w:p><w:r> không đóng", "<w:p><w:r>".repeat(40_000)],
    ["run có <w:t> không đóng", `<w:p><w:r>${"<w:t>x".repeat(60_000)}</w:r></w:p>`],
    ["công thức không đóng", `<w:p>${"<m:oMath ".repeat(60_000)}</w:p>`],
    ["thẻ mở thiếu dấu >", `<w:p>${"<w:r ".repeat(60_000)}</w:p>`],
  ])("%s: đọc xong nhanh (thời gian tuyến tính)", (_, xml) => {
    const t = performance.now();
    parseDocumentXml(doc(xml));
    expect(performance.now() - t).toBeLessThan(300);
  });
});
