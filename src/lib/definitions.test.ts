import { describe, expect, it } from "vitest";
import { LoginSchema, RegisterSchema } from "./definitions";

const valid = { name: "Nguyễn Văn A", email: "A@Example.com ", password: "matkhau123", role: "STUDENT" };

describe("RegisterSchema", () => {
  it("chấp nhận dữ liệu hợp lệ và chuẩn hóa email", () => {
    const r = RegisterSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("a@example.com");
  });
  it("từ chối vai trò ADMIN từ form đăng ký", () => {
    expect(RegisterSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });
  it("từ chối mật khẩu ngắn, thiếu chữ hoặc thiếu số", () => {
    expect(RegisterSchema.safeParse({ ...valid, password: "abc123" }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, password: "12345678" }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, password: "abcdefgh" }).success).toBe(false);
  });
  it("từ chối email sai và tên quá ngắn", () => {
    expect(RegisterSchema.safeParse({ ...valid, email: "khong-phai-email" }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, name: "A" }).success).toBe(false);
  });
});

describe("LoginSchema", () => {
  it("yêu cầu email hợp lệ và mật khẩu không rỗng", () => {
    expect(LoginSchema.safeParse({ email: "a@b.vn", password: "x" }).success).toBe(true);
    expect(LoginSchema.safeParse({ email: "a@b.vn", password: "" }).success).toBe(false);
    expect(LoginSchema.safeParse({ email: "sai", password: "x" }).success).toBe(false);
  });
});
