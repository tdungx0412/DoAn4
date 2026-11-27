import { describe, expect, it } from "vitest";
import { formatVn, parseVnDateTime, toVnInput } from "./datetime";

describe("parseVnDateTime", () => {
  it("hiểu giờ nhập là giờ Việt Nam (UTC+7)", () => {
    expect(parseVnDateTime("2026-12-01T07:00")?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(parseVnDateTime("2026-12-01T00:30")?.toISOString()).toBe("2026-11-30T17:30:00.000Z");
  });
  it("từ chối định dạng sai", () => {
    for (const bad of ["", "abc", "2026-12-01", "2026-12-01 07:00", "2026-12-01T07:00:00", "01/12/2026 07:00"]) {
      expect(parseVnDateTime(bad)).toBeNull();
    }
  });
  it("từ chối ngày giờ không có thật", () => {
    expect(parseVnDateTime("2026-02-31T10:00")).toBeNull();
    expect(parseVnDateTime("2026-13-01T10:00")).toBeNull();
    expect(parseVnDateTime("2026-12-01T25:00")).toBeNull();
    expect(parseVnDateTime("2026-12-01T10:61")).toBeNull();
  });
  it("nhận năm nhuận đúng", () => {
    expect(parseVnDateTime("2028-02-29T10:00")).not.toBeNull();
    expect(parseVnDateTime("2027-02-29T10:00")).toBeNull();
  });
});

describe("toVnInput và formatVn", () => {
  it("chuyển đi chuyển lại không đổi", () => {
    for (const v of ["2026-12-01T07:00", "2026-01-01T00:00", "2026-12-31T23:59"]) {
      expect(toVnInput(parseVnDateTime(v)!)).toBe(v);
    }
  });
  it("giờ UTC được đổi sang giờ VN khi hiển thị", () => {
    expect(toVnInput(new Date("2026-12-01T17:30:00Z"))).toBe("2026-12-02T00:30");
    expect(formatVn(new Date("2026-12-01T00:00:00Z"))).toBe("07:00 01/12/2026");
  });
});
