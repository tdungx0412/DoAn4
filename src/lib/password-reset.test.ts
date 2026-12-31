import { describe, expect, it } from "vitest";
import {
  RESET_TOKEN_TTL_MS,
  buildResetLink,
  generateResetToken,
  hashResetToken,
  isResetTokenShape,
  isSessionRevoked,
  resetTokenState,
} from "./password-reset";

const NOW = new Date("2026-12-31T10:00:00Z");

describe("generateResetToken / hashResetToken", () => {
  it("sinh mã ngẫu nhiên đủ dài, khác nhau mỗi lần, đúng dạng base64url", () => {
    const a = generateResetToken();
    const b = generateResetToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isResetTokenShape(a)).toBe(true);
  });

  it("băm SHA-256 cố định (hex 64 ký tự), không trùng với mã gốc", () => {
    const t = generateResetToken();
    expect(hashResetToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetToken(t)).toBe(hashResetToken(t));
    expect(hashResetToken(t)).not.toBe(t);
    expect(hashResetToken(t)).not.toBe(hashResetToken(generateResetToken()));
  });
});

describe("isResetTokenShape", () => {
  it("từ chối chuỗi sai dạng trước khi chạm CSDL", () => {
    for (const bad of ["", "abc", "a".repeat(42), "a".repeat(44), "a".repeat(42) + "!", " " + "a".repeat(43), "a".repeat(43) + "\n"]) {
      expect(isResetTokenShape(bad)).toBe(false);
    }
    expect(isResetTokenShape("a".repeat(43))).toBe(true);
  });
});

describe("resetTokenState", () => {
  const inFuture = new Date(NOW.getTime() + 60_000);
  it("không có dòng nào: missing", () => {
    expect(resetTokenState(null, NOW)).toBe("missing");
  });
  it("còn hạn và chưa dùng: valid", () => {
    expect(resetTokenState({ expiresAt: inFuture, usedAt: null }, NOW)).toBe("valid");
  });
  it("đúng lúc hết hạn thì coi là đã hết", () => {
    expect(resetTokenState({ expiresAt: NOW, usedAt: null }, NOW)).toBe("expired");
    expect(resetTokenState({ expiresAt: new Date(NOW.getTime() - 1), usedAt: null }, NOW)).toBe("expired");
  });
  it("đã dùng thì used, kể cả khi còn hạn", () => {
    expect(resetTokenState({ expiresAt: inFuture, usedAt: new Date(NOW.getTime() - 5) }, NOW)).toBe("used");
  });
  it("hạn dùng là 30 phút", () => {
    expect(RESET_TOKEN_TTL_MS).toBe(30 * 60_000);
  });
});

describe("buildResetLink", () => {
  it("ghép từ APP_URL, bỏ dấu / thừa, mã nằm trong query", () => {
    expect(buildResetLink("https://luyenthi.vn/", "tok")).toBe("https://luyenthi.vn/reset-password?token=tok");
    expect(buildResetLink("http://localhost:3000", "tok")).toBe("http://localhost:3000/reset-password?token=tok");
  });
  it("mã luôn được mã hóa URL", () => {
    expect(buildResetLink("http://localhost:3000", "a b&c")).toBe("http://localhost:3000/reset-password?token=a%20b%26c");
  });
});

describe("isSessionRevoked (phiên cấp trước lúc đổi mật khẩu thì vô hiệu)", () => {
  const changed = new Date("2026-12-31T10:00:00.900Z");
  const sec = Math.floor(changed.getTime() / 1000);

  it("chưa từng đổi mật khẩu: không hủy", () => {
    expect(isSessionRevoked(sec - 1000, null)).toBe(false);
  });
  it("phiên cấp trước lúc đổi: hủy", () => {
    expect(isSessionRevoked(sec - 1, changed)).toBe(true);
  });
  it("phiên cấp cùng giây hoặc sau lúc đổi: giữ (đăng nhập ngay sau khi đổi vẫn dùng được)", () => {
    expect(isSessionRevoked(sec, changed)).toBe(false);
    expect(isSessionRevoked(sec + 5, changed)).toBe(false);
  });
  it("phiên cũ không có thời điểm cấp (iat) mà tài khoản đã đổi mật khẩu: hủy", () => {
    expect(isSessionRevoked(undefined, changed)).toBe(true);
    expect(isSessionRevoked(undefined, null)).toBe(false);
  });
});
