import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readDocxParagraphs } from "./docx-reader";
import { recognizeQuestions } from "./recognize";
import { flagLevel } from "./types";

// Đáp án tô vàng của file mẫu, lấy bằng một script độc lập (không dùng code trong src/lib/doc-import)
// và đối chiếu tay các câu 3, 6, 8, 16, 56, 76, 141, 142, 144, 145, 146, 150.
const EXPECTED =
  "DAACADCBDBCDDBDBAAACBCDACDAABBDDCABBBBDDDBBCCCBAAAADABBCADBBABABBCBAACDACCBABBDCCDCBCBCABCCADABCDCCADBCBACCBCACCADBADAACADBADCDBCCABBBADBBABCCADBCDDDD";

describe("file mẫu 150cauhoiTN.docx", async () => {
  const bytes = new Uint8Array(readFileSync(join(__dirname, "__fixtures__", "150cauhoiTN.docx")));
  const { questions, warnings } = recognizeQuestions(await readDocxParagraphs(bytes));
  const byNumber = (n: number) => questions.find((q) => q.number === n)!;

  it("đọc đủ 150 câu, số 1..150, không cảnh báo chung", () => {
    expect(questions.map((q) => q.number)).toEqual(Array.from({ length: 150 }, (_, i) => i + 1));
    expect(warnings).toEqual([]);
  });

  it("đáp án khớp 150 đáp án tô vàng", () => {
    expect(questions.map((q) => q.answer ?? "?").join("")).toBe(EXPECTED);
  });

  it("không câu nào có cờ đỏ hoặc chặn", () => {
    const bad = questions.filter((q) => q.flags.some((f) => flagLevel(f) === "red" || flagLevel(f) === "block"));
    expect(bad.map((q) => [q.number, q.flags])).toEqual([]);
  });

  it("chỉ các câu tự sửa bố cục mới có cờ vàng", () => {
    const yellow = questions.filter((q) => q.flags.length > 0).map((q) => q.number);
    expect(yellow).toEqual([6, 56, 141, 142, 144, 145, 146]);
  });

  it("các câu bố cục đặc biệt", () => {
    expect(byNumber(6).options?.D).toBe("Xanh Ximông, S. Phuriê, R. Oen");
    expect(byNumber(56).options?.C).toBe("Gia đình");
    expect(byNumber(141).options?.B).toMatch(/^Nâng cao năng suất/);
    expect(byNumber(3).options?.D).toMatch(/của C\. Mác và Ph\. Ăngghen$/);
    expect(byNumber(8).content).toMatch(/chủ nghĩa xã hội khoa học\?$/);
  });
});
