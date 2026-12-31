import { SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { decrypt, encrypt } from "./jwt";

const secret = "chuoi-bi-mat-chi-dung-trong-test-123456";

beforeAll(() => {
  process.env.SESSION_SECRET = secret;
});

const inOneHour = () => new Date(Date.now() + 3600_000);

describe("jwt phiên đăng nhập", () => {
  it("mã hóa rồi giải mã được đúng userId và role", async () => {
    const token = await encrypt({ userId: "u1", role: "TEACHER", expiresAt: inOneHour() });
    const session = await decrypt(token);
    expect(session).toMatchObject({ userId: "u1", role: "TEACHER" });
    // Thời điểm cấp phiên (giây) để biết phiên có cấp trước lúc đổi mật khẩu không.
    expect(Math.abs((session?.iat ?? 0) - Date.now() / 1000)).toBeLessThan(5);
  });
  it("từ chối token rỗng, rác hoặc bị sửa", async () => {
    expect(await decrypt(undefined)).toBeNull();
    expect(await decrypt("khong.phai.token")).toBeNull();
    const token = await encrypt({ userId: "u1", role: "STUDENT", expiresAt: inOneHour() });
    expect(await decrypt(token.slice(0, -2) + "xx")).toBeNull();
  });
  it("từ chối token đã hết hạn", async () => {
    const token = await encrypt({ userId: "u1", role: "STUDENT", expiresAt: new Date(Date.now() - 60_000) });
    expect(await decrypt(token)).toBeNull();
  });
  it("từ chối token ký bằng khóa khác", async () => {
    const forged = await new SignJWT({ userId: "u1", role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("khoa-gia-mao-khac-hoan-toan-1234567"));
    expect(await decrypt(forged)).toBeNull();
  });
  it("từ chối token có vai trò không hợp lệ dù chữ ký đúng", async () => {
    const bad = await new SignJWT({ userId: "u1", role: "SUPERUSER" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(secret));
    expect(await decrypt(bad)).toBeNull();
  });
});
