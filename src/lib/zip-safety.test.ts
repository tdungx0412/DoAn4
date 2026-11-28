import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { isSafeZip, MAX_UNCOMPRESSED_BYTES, zipDeclaredSize } from "./zip-safety";

async function realXlsx() {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet("A").addRow(["xin chào", 1, 2]);
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

describe("zipDeclaredSize / isSafeZip", () => {
  it("file .xlsx thật: đọc được kích thước khai báo và được chấp nhận", async () => {
    const bytes = await realXlsx();
    const size = zipDeclaredSize(bytes);
    expect(size).not.toBeNull();
    expect(size!).toBeGreaterThan(0);
    expect(size!).toBeLessThan(MAX_UNCOMPRESSED_BYTES);
    expect(isSafeZip(bytes)).toBe(true);
  });

  it("BOM NÉN: file vài KB khai báo giải nén ra 30 MB bị từ chối mà không cần giải nén", async () => {
    const zip = new JSZip();
    zip.file("bom.xml", new Uint8Array(30 * 1024 * 1024), { compression: "DEFLATE", compressionOptions: { level: 9 } });
    const bytes = new Uint8Array(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
    expect(bytes.length).toBeLessThan(200 * 1024); // rất nhỏ
    expect(zipDeclaredSize(bytes)).toBe(30 * 1024 * 1024);
    expect(isSafeZip(bytes)).toBe(false);
  });

  it("nhiều tệp nhỏ cộng lại vượt giới hạn cũng bị từ chối", async () => {
    const zip = new JSZip();
    for (let i = 0; i < 8; i++) zip.file(`f${i}.bin`, new Uint8Array(3 * 1024 * 1024), { compression: "DEFLATE" });
    const bytes = new Uint8Array(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
    expect(zipDeclaredSize(bytes)).toBe(24 * 1024 * 1024);
    expect(isSafeZip(bytes)).toBe(false);
  });

  it("quá nhiều tệp bên trong thì từ chối", async () => {
    const zip = new JSZip();
    for (let i = 0; i < 250; i++) zip.file(`f${i}.txt`, "x");
    const bytes = new Uint8Array(await zip.generateAsync({ type: "uint8array" }));
    expect(zipDeclaredSize(bytes)).toBeNull();
    expect(isSafeZip(bytes)).toBe(false);
  });

  it("không phải zip, file rỗng, file bị cắt cụt, file giả đuôi: đều bị từ chối, không ném lỗi", async () => {
    const enc = new TextEncoder();
    for (const bad of [new Uint8Array(0), enc.encode("khong phai zip"), enc.encode("<html></html>"), new Uint8Array(100), enc.encode("PK\u0003\u0004rac")]) {
      expect(isSafeZip(bad)).toBe(false);
      expect(zipDeclaredSize(bad)).toBeNull();
    }
    const real = await realXlsx();
    expect(isSafeZip(real.slice(0, real.length - 30))).toBe(false); // mất bảng thư mục cuối
    expect(isSafeZip(real.slice(0, 50))).toBe(false);
  });

  it("bảng thư mục bị sửa trỏ ra ngoài file thì từ chối, không ném lỗi", async () => {
    const real = await realXlsx();
    const broken = new Uint8Array(real);
    const view = new DataView(broken.buffer);
    for (let i = broken.length - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        view.setUint32(i + 16, 0x7fffffff, true); // offset bảng thư mục rất lớn
        break;
      }
    }
    expect(isSafeZip(broken)).toBe(false);
  });
});
