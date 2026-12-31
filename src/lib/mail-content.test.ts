import { describe, expect, it } from "vitest";
import { buildResetEmail, readMailConfig } from "./mail-content";

describe("readMailConfig", () => {
  const base = { SMTP_USER: "a@gmail.com", SMTP_PASSWORD: "abcd efgh ijkl mnop", APP_URL: "http://localhost:3000" };

  it("đủ cấu hình: trả về, bỏ khoảng trắng trong mật khẩu ứng dụng, MAIL_FROM mặc định theo SMTP_USER", () => {
    const c = readMailConfig(base);
    expect(c).toEqual({
      user: "a@gmail.com",
      password: "abcdefghijklmnop",
      from: "Luyện thi THPT <a@gmail.com>",
      appUrl: "http://localhost:3000",
    });
  });

  it("MAIL_FROM tự đặt thì dùng", () => {
    expect(readMailConfig({ ...base, MAIL_FROM: "Thầy Hoa <a@gmail.com>" })?.from).toBe("Thầy Hoa <a@gmail.com>");
  });

  it("thiếu bất kỳ giá trị nào hoặc để trống: null (coi như chưa cấu hình)", () => {
    expect(readMailConfig({})).toBeNull();
    expect(readMailConfig({ ...base, SMTP_USER: undefined })).toBeNull();
    expect(readMailConfig({ ...base, SMTP_PASSWORD: "   " })).toBeNull();
    expect(readMailConfig({ ...base, APP_URL: "" })).toBeNull();
  });

  it("giữ nguyên giá trị mẫu trong .env.example thì coi như chưa cấu hình", () => {
    expect(readMailConfig({ ...base, SMTP_PASSWORD: "mat-khau-ung-dung-16-ky-tu" })).toBeNull();
  });

  it("APP_URL phải là http(s), nếu không coi như chưa cấu hình", () => {
    expect(readMailConfig({ ...base, APP_URL: "javascript:alert(1)" })).toBeNull();
    expect(readMailConfig({ ...base, APP_URL: "luyenthi.vn" })).toBeNull();
    expect(readMailConfig({ ...base, APP_URL: "https://luyenthi.vn/" })?.appUrl).toBe("https://luyenthi.vn");
  });
});

describe("buildResetEmail", () => {
  const link = "http://localhost:3000/reset-password?token=abc";

  it("có tiêu đề, liên kết, thời hạn 30 phút, cả bản chữ thường và HTML", () => {
    const m = buildResetEmail({ name: "Lê Minh An", link });
    expect(m.subject).toContain("Đặt lại mật khẩu");
    expect(m.text).toContain(link);
    expect(m.text).toContain("30 phút");
    expect(m.text).toContain("Lê Minh An");
    expect(m.html).toContain(`href="${link}"`);
  });

  it("tên người dùng tự đặt được: phải thoát ký tự HTML", () => {
    const m = buildResetEmail({ name: `<img src=x onerror=alert(1)> & "q"`, link });
    expect(m.html).not.toContain("<img");
    expect(m.html).toContain("&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot;");
  });

  it("liên kết cũng được thoát khi đưa vào thuộc tính HTML", () => {
    const m = buildResetEmail({ name: "A", link: `http://x/?a="><script>` });
    expect(m.html).not.toContain(`"><script>`);
  });

  it("dặn bỏ qua thư nếu không phải mình yêu cầu", () => {
    expect(buildResetEmail({ name: "A", link }).text).toContain("không phải bạn");
  });
});
