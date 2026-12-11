import { describe, expect, it } from "vitest";
import { parseImportRows, TEMPLATE_HEADER } from "@/lib/question-import";
import { docDuplicateKey, escapeDollar, itemsToRows, type ConfirmItem } from "./to-rows";

const item = (number: number, answer: ConfirmItem["answer"], content = `Câu hỏi số ${number}?`): ConfirmItem => ({
  number,
  content,
  options: { A: "Một", B: "Hai", C: "Ba", D: "Bốn" },
  answer,
});

describe("escapeDollar", () => {
  it("đổi $ thành \\$, giữ \\$ đã có", () => {
    expect(escapeDollar("Giá $5 và \\$3")).toBe("Giá \\$5 và \\$3");
    expect(escapeDollar("Không có")).toBe("Không có");
  });
});

describe("docDuplicateKey", () => {
  const opts = { A: "Một", B: "Hai", C: "Ba", D: "Bốn" };
  it("cùng lời dẫn nhưng khác phương án là hai câu khác nhau (câu 14 và 83 của file mẫu)", () => {
    expect(docDuplicateKey("Chọn phương án đúng?", opts)).not.toBe(docDuplicateKey("Chọn phương án đúng?", { ...opts, D: "Năm" }));
  });
  it("bỏ qua hoa thường và khoảng trắng thừa", () => {
    expect(docDuplicateKey("Chọn  phương án ĐÚNG?", { ...opts, A: " một " })).toBe(docDuplicateKey("chọn phương án đúng?", opts));
  });
});

describe("itemsToRows", () => {
  it("dựng đúng các dòng theo file mẫu Excel", () => {
    const rows = itemsToRows([item(1, "B")]);
    expect(rows[0]).toEqual(TEMPLATE_HEADER);
    expect(rows[1]).toEqual(["CHON1", "Câu hỏi số 1?", "Thông hiểu", "", "Một", "Hai", "Ba", "Bốn", "B", ""]);
  });

  it("qua được bộ kiểm tra của luồng Excel, đáp án đúng chữ cái", () => {
    const parsed = parseImportRows(itemsToRows([item(1, "B"), item(2, "D", "Giá $5 là bao nhiêu?")]), "mon");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.errors).toEqual([]);
    expect(parsed.valid).toHaveLength(2);
    const correct = parsed.valid.map((v) => v.data.options.find((o) => o.isCorrect)?.label);
    expect(correct).toEqual(["B", "D"]);
    expect(parsed.valid[1].data.content).toBe("Giá \\$5 là bao nhiêu?");
  });
});
