import { describe, expect, it } from "vitest";
import { checkEnv, cookieSecure } from "./env-check";

const good = { DATABASE_URL: "mysql://root:abc123@localhost:3306/luyenthi", SESSION_SECRET: "x".repeat(40) };

describe("checkEnv", () => {
  it("cấu hình đúng thì không có vấn đề", () => {
    expect(checkEnv(good, true)).toEqual([]);
    expect(checkEnv(good, false)).toEqual([]);
  });
  it("thiếu biến", () => {
    expect(checkEnv({}, false)).toHaveLength(2);
    expect(checkEnv({ ...good, DATABASE_URL: "" }, false)[0]).toContain("DATABASE_URL");
    expect(checkEnv({ ...good, SESSION_SECRET: undefined }, false)[0]).toContain("SESSION_SECRET");
  });
  it("DATABASE_URL sai giao thức hoặc còn là giá trị mẫu", () => {
    expect(checkEnv({ ...good, DATABASE_URL: "postgres://x" }, false)[0]).toContain("mysql://");
    expect(checkEnv({ ...good, DATABASE_URL: "mysql://root:MAT_KHAU_MYSQL_CUA_BAN@localhost:3306/luyenthi" }, false)[0]).toContain("giá trị mẫu");
  });
  it("SESSION_SECRET: giá trị mẫu bị từ chối, bản thật cần dài hơn bản phát triển", () => {
    expect(checkEnv({ ...good, SESSION_SECRET: "doi-thanh-chuoi-ngau-nhien-dai" }, false)[0]).toContain("giá trị mẫu");
    const mid = { ...good, SESSION_SECRET: "y".repeat(20) };
    expect(checkEnv(mid, false)).toEqual([]);
    expect(checkEnv(mid, true)[0]).toContain("32");
    expect(checkEnv({ ...good, SESSION_SECRET: "ngan" }, false)[0]).toContain("16");
  });
  it("báo đủ mọi vấn đề cùng lúc", () => {
    expect(checkEnv({ DATABASE_URL: "x", SESSION_SECRET: "a" }, true)).toHaveLength(2);
  });
});

describe("cookieSecure", () => {
  it("mặc định bật ở bản thật, tắt khi chạy dev", () => {
    expect(cookieSecure({ NODE_ENV: "production" })).toBe(true);
    expect(cookieSecure({ NODE_ENV: "development" })).toBe(false);
  });
  it("COOKIE_SECURE=false tắt cờ Secure để dùng qua LAN bằng http", () => {
    expect(cookieSecure({ NODE_ENV: "production", COOKIE_SECURE: "false" })).toBe(false);
    expect(cookieSecure({ NODE_ENV: "production", COOKIE_SECURE: " FALSE " })).toBe(false);
    expect(cookieSecure({ NODE_ENV: "development", COOKIE_SECURE: "true" })).toBe(true);
  });
  it("giá trị lạ thì giữ mặc định (an toàn)", () => {
    expect(cookieSecure({ NODE_ENV: "production", COOKIE_SECURE: "no" })).toBe(true);
  });
});
