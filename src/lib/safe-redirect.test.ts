import { describe, expect, it } from "vitest";
import { safeNextPath, withNext } from "./safe-redirect";

describe("safeNextPath", () => {
  it("nhận đường dẫn nội bộ, giữ nguyên query", () => {
    expect(safeNextPath("/join?code=ABC234")).toBe("/join?code=ABC234");
    expect(safeNextPath("/student/classes")).toBe("/student/classes");
    expect(safeNextPath("/teacher/exams/abc?page=2&q=x")).toBe("/teacher/exams/abc?page=2&q=x");
    expect(safeNextPath("  /join  ")).toBe("/join");
  });
  it("từ chối địa chỉ tuyệt đối và dạng trang ngoài", () => {
    for (const bad of [
      "https://evil.example",
      "http://evil.example/join",
      "//evil.example",
      "///evil.example",
      "/\\evil.example",
      "\\evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "evil.example",
      "join?code=1",
      "mailto:a@b.c",
    ]) {
      expect(safeNextPath(bad), bad).toBeNull();
    }
  });
  it("từ chối ký tự điều khiển (tab, xuống dòng) dùng để qua mặt bộ lọc", () => {
    expect(safeNextPath("/\t/evil.example")).toBeNull();
    expect(safeNextPath("/join\r\nSet-Cookie: x=1")).toBeNull();
    expect(safeNextPath("/join\u0000")).toBeNull();
  });
  it("từ chối giá trị rỗng, quá dài, không phải chuỗi", () => {
    expect(safeNextPath("")).toBeNull();
    expect(safeNextPath("   ")).toBeNull();
    expect(safeNextPath("/" + "a".repeat(301))).toBeNull();
    for (const v of [null, undefined, 123, {}, [], ["/join"]]) expect(safeNextPath(v)).toBeNull();
  });
  it("không quay lại trang đăng nhập hoặc đăng ký (tránh vòng lặp)", () => {
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath("/login?next=/join")).toBeNull();
    expect(safeNextPath("/register")).toBeNull();
  });
  it("chuẩn hóa đường dẫn có ../ nhưng không thoát khỏi trang này", () => {
    expect(safeNextPath("/a/../join")).toBe("/join");
    expect(safeNextPath("/../../join")).toBe("/join");
  });
  it("dấu % đã mã hóa vẫn là đường dẫn nội bộ", () => {
    expect(safeNextPath("/%2F/evil.example")).toBe("/%2F/evil.example");
  });
});

describe("withNext", () => {
  it("ghép next đã mã hóa vào đường dẫn", () => {
    expect(withNext("/login", "/join?code=ABC234")).toBe("/login?next=%2Fjoin%3Fcode%3DABC234");
    expect(withNext("/register", null)).toBe("/register");
  });
});
