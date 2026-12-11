import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readPdfParagraphs } from "./pdf-reader";
import { recognizeQuestions } from "./recognize";

const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, "__fixtures__", name)));

describe("readPdfParagraphs", () => {
  it("đọc từng dòng, giữ dấu tiếng Việt, gộp các mảnh chữ cùng dòng theo thứ tự trái sang phải", async () => {
    const paras = await readPdfParagraphs(fixture("de-mau.pdf"));
    const texts = paras.map((p) => p.text);
    expect(texts[0]).toBe("TRƯỜNG THPT DEMO – ĐỀ KIỂM TRA 15 PHÚT");
    expect(texts).toContain("Câu 1. Số nguyên tố chẵn duy nhất là số nào?");
    expect(texts).toContain("A. 1 B. 2 C. 4 D. 9");
    expect(texts).toContain("A. 50 °C B. 80 °C");
    expect(paras.every((p) => p.runs.length === 1 && !p.hasMath && !p.hasImage)).toBe(true);
  });

  it("nhận diện 3 câu và đáp án từ dòng 'Đáp án' và bảng đáp án cuối đề", async () => {
    const { questions, warnings } = recognizeQuestions(await readPdfParagraphs(fixture("de-mau.pdf")));
    expect(warnings).toEqual([]);
    expect(questions.map((q) => [q.number, q.answer, q.flags])).toEqual([
      [1, "B", []],
      [2, "C", []],
      [3, "D", []],
    ]);
    expect(questions[1].content).toBe("Chọn phát biểu đúng về quá trình quang hợp ở thực vật xanh khi có ánh sáng mặt trời chiếu vào lá cây?");
    expect(questions[1].options?.C).toBe("Tổng hợp chất hữu cơ từ khí cacbonic và nước, đồng thời giải phóng khí oxi ra môi trường xung quanh");
    expect(questions[2].options).toEqual({ A: "50 °C", B: "80 °C", C: "90 °C", D: "100 °C" });
  });

  it("PDF không có chữ (như bản scan) → không có đoạn nào", async () => {
    expect(await readPdfParagraphs(fixture("trang-trang.pdf"))).toEqual([]);
  });

  it("quá số trang cho phép → lỗi TOO_MANY_PAGES", async () => {
    await expect(readPdfParagraphs(fixture("de-mau.pdf"), { maxPages: 0 })).rejects.toMatchObject({ code: "TOO_MANY_PAGES" });
  });

  it("đọc quá thời gian cho phép hoặc quá nhiều mảnh chữ → lỗi TOO_SLOW (file PDF cố ý gây chậm)", async () => {
    await expect(readPdfParagraphs(fixture("de-mau.pdf"), { maxMs: -1 })).rejects.toMatchObject({ code: "TOO_SLOW" });
    await expect(readPdfParagraphs(fixture("de-mau.pdf"), { maxItems: 5 })).rejects.toMatchObject({ code: "TOO_SLOW" });
  });

  it("không phải PDF → ném lỗi", async () => {
    await expect(readPdfParagraphs(new TextEncoder().encode("không phải pdf"))).rejects.toThrow();
  });
});
