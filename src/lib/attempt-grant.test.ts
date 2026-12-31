import { describe, expect, it } from "vitest";
import { applyGrant, parseDeadlineExtension, parseGrantForm, parseVoidReason, MAX_EXTRA_ATTEMPTS } from "./attempt-grant";

const NOW = new Date("2026-12-31T10:00:00+07:00");
const CLOSE = new Date("2026-12-31T12:00:00+07:00");
const LATER = new Date("2026-12-31T18:00:00+07:00");
const EARLIER = new Date("2026-12-31T11:00:00+07:00");

describe("applyGrant", () => {
  const a = { maxAttempts: 2, closeAt: CLOSE };
  it("không có grant: giữ nguyên", () => {
    expect(applyGrant(a, null)).toEqual(a);
  });
  it("cộng thêm lượt", () => {
    expect(applyGrant(a, { extraAttempts: 3, closeAt: null }).maxAttempts).toBe(5);
  });
  it("giờ đóng riêng muộn hơn giờ đóng chung thì thay thế", () => {
    expect(applyGrant(a, { extraAttempts: 1, closeAt: LATER }).closeAt).toEqual(LATER);
  });
  it("giờ đóng riêng sớm hơn giờ đóng chung thì bỏ qua (không bao giờ rút ngắn)", () => {
    expect(applyGrant(a, { extraAttempts: 1, closeAt: EARLIER }).closeAt).toEqual(CLOSE);
  });
  it("bài không có giờ đóng: giữ không có giờ đóng", () => {
    expect(applyGrant({ maxAttempts: 1, closeAt: null }, { extraAttempts: 1, closeAt: LATER }).closeAt).toBeNull();
  });
  it("không sửa đối tượng đầu vào", () => {
    const input = { maxAttempts: 2, closeAt: CLOSE };
    applyGrant(input, { extraAttempts: 1, closeAt: LATER });
    expect(input).toEqual({ maxAttempts: 2, closeAt: CLOSE });
  });
});

function fd(entries: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

describe("parseGrantForm", () => {
  it("đọc số lượt và bỏ trống giờ đóng", () => {
    const r = parseGrantForm(fd({ studentId: "s1", extraAttempts: "2", closeAt: "" }), NOW);
    expect(r).toEqual({ ok: true, data: { studentId: "s1", extraAttempts: 2, closeAt: null } });
  });
  it("giờ đóng nhập theo giờ Việt Nam", () => {
    const r = parseGrantForm(fd({ studentId: "s1", extraAttempts: "1", closeAt: "2026-12-31T18:00" }), NOW);
    expect(r.ok && r.data.closeAt?.toISOString()).toBe(LATER.toISOString());
  });
  it("từ chối số lượt âm, quá lớn, không phải số nguyên", () => {
    for (const v of ["-1", String(MAX_EXTRA_ATTEMPTS + 1), "1.5", "abc", ""]) {
      expect(parseGrantForm(fd({ studentId: "s1", extraAttempts: v }), NOW).ok, v).toBe(false);
    }
  });
  it("0 lượt mà không có giờ đóng riêng: hợp lệ (để thu hồi grant)", () => {
    expect(parseGrantForm(fd({ studentId: "s1", extraAttempts: "0" }), NOW).ok).toBe(true);
  });
  it("giờ đóng riêng đã qua: từ chối", () => {
    const r = parseGrantForm(fd({ studentId: "s1", extraAttempts: "1", closeAt: "2026-12-30T10:00" }), NOW);
    expect(r.ok).toBe(false);
  });
  it("thiếu học sinh: từ chối", () => {
    expect(parseGrantForm(fd({ extraAttempts: "1" }), NOW).ok).toBe(false);
  });
});

describe("parseDeadlineExtension", () => {
  it("nhận số phút nguyên 1..120", () => {
    expect(parseDeadlineExtension("15")).toEqual({ ok: true, minutes: 15 });
    expect(parseDeadlineExtension("120")).toEqual({ ok: true, minutes: 120 });
  });
  it("từ chối 0, âm, quá 120, không phải số nguyên", () => {
    for (const v of ["0", "-5", "121", "2.5", "abc", "", null]) expect(parseDeadlineExtension(v).ok, String(v)).toBe(false);
  });
});

describe("parseVoidReason", () => {
  it("cắt khoảng trắng, bắt buộc có lý do", () => {
    expect(parseVoidReason("  Rời tab nhiều lần  ")).toEqual({ ok: true, reason: "Rời tab nhiều lần" });
    expect(parseVoidReason("   ").ok).toBe(false);
    expect(parseVoidReason(null).ok).toBe(false);
  });
  it("tối đa 200 ký tự", () => {
    expect(parseVoidReason("a".repeat(200)).ok).toBe(true);
    expect(parseVoidReason("a".repeat(201)).ok).toBe(false);
  });
});
