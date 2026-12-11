import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { detectFileKind } from "./detect";

const zipWith = async (files: Record<string, string>) => {
  const zip = new JSZip();
  for (const [name, body] of Object.entries(files)) zip.file(name, body);
  return new Uint8Array(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
};
const bytes = (s: string) => new TextEncoder().encode(s);

describe("detectFileKind (theo nội dung, không theo đuôi file)", () => {
  it("PDF", async () => {
    expect(await detectFileKind(bytes("%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF"))).toBe("pdf");
  });
  it("Word: zip có word/document.xml", async () => {
    expect(await detectFileKind(await zipWith({ "[Content_Types].xml": "<x/>", "word/document.xml": "<w:document/>" }))).toBe("docx");
  });
  it("Excel: zip có xl/workbook.xml", async () => {
    expect(await detectFileKind(await zipWith({ "[Content_Types].xml": "<x/>", "xl/workbook.xml": "<workbook/>" }))).toBe("xlsx");
  });
  it("ảnh PNG, chữ thường, zip không phải Office, rỗng → không nhận", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    expect(await detectFileKind(png)).toBeNull();
    expect(await detectFileKind(bytes("Câu 1 Hỏi gì? A x B y"))).toBeNull();
    expect(await detectFileKind(await zipWith({ "readme.txt": "hi" }))).toBeNull();
    expect(await detectFileKind(new Uint8Array())).toBeNull();
  });
  it("zip hỏng (đầu PK nhưng không đọc được) → không nhận, không ném lỗi", async () => {
    expect(await detectFileKind(bytes("PK\u0003\u0004 không phải zip thật"))).toBeNull();
  });
});
