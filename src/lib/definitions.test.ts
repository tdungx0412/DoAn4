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
  it("giới hạn mật khẩu theo BYTE (bcrypt chỉ đọc 72 byte đầu), không theo số ký tự", () => {
    // 50 chữ "ă" = 100 byte nhưng chỉ 50 ký tự: bcrypt cắt, hai mật khẩu khác đuôi sẽ băm giống hệt nhau.
    const vi = "ă".repeat(50) + "1a";
    const r = RegisterSchema.safeParse({ ...valid, password: vi });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/72 byte/);
    // Đúng 72 byte (ASCII) vẫn được; 73 byte thì không.
    expect(RegisterSchema.safeParse({ ...valid, password: "a1".repeat(36) }).success).toBe(true);
    expect(RegisterSchema.safeParse({ ...valid, password: "a1".repeat(36) + "x" }).success).toBe(false);
    // Tiếng Việt vừa 72 byte: 35 chữ "ă" (70 byte) + "a1" (2 byte).
    expect(RegisterSchema.safeParse({ ...valid, password: "ă".repeat(35) + "a1" }).success).toBe(true);
  });
  it("đổi mật khẩu cũng áp giới hạn byte", () => {
    const bad = ChangePasswordSchema.safeParse({ currentPassword: "cu12345678", newPassword: "ă".repeat(50) + "1a", confirmPassword: "ă".repeat(50) + "1a" });
    expect(bad.success).toBe(false);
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

import { ChangePasswordSchema, ProfileSchema } from "./definitions";

describe("ProfileSchema", () => {
  it("cắt khoảng trắng, từ chối tên quá ngắn hoặc quá dài", () => {
    const r = ProfileSchema.safeParse({ name: "  Nguyễn Văn An  " });
    expect(r.success && r.data.name).toBe("Nguyễn Văn An");
    expect(ProfileSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(ProfileSchema.safeParse({ name: "x".repeat(101) }).success).toBe(false);
    expect(ProfileSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});

describe("ChangePasswordSchema", () => {
  const ok = { currentPassword: "cu12345678", newPassword: "moi12345678", confirmPassword: "moi12345678" };
  it("chấp nhận khi hợp lệ", () => {
    expect(ChangePasswordSchema.safeParse(ok).success).toBe(true);
  });
  it("mật khẩu mới phải theo đúng quy tắc đăng ký (dài, có chữ, có số)", () => {
    for (const bad of ["ngan1", "toanchucai", "123456789012"]) {
      expect(ChangePasswordSchema.safeParse({ ...ok, newPassword: bad, confirmPassword: bad }).success, bad).toBe(false);
    }
  });
  it("nhập lại phải khớp, và chỉ ra đúng ô", () => {
    const r = ChangePasswordSchema.safeParse({ ...ok, confirmPassword: "khac12345678" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path[0] === "confirmPassword")).toBe(true);
  });
  it("mật khẩu mới không được trùng mật khẩu hiện tại", () => {
    const r = ChangePasswordSchema.safeParse({ ...ok, newPassword: "cu12345678", confirmPassword: "cu12345678" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some((i) => i.path[0] === "newPassword")).toBe(true);
  });
  it("bắt buộc nhập mật khẩu hiện tại", () => {
    expect(ChangePasswordSchema.safeParse({ ...ok, currentPassword: "" }).success).toBe(false);
  });
});
