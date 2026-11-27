import * as z from "zod";

// Cắt khoảng trắng và đổi chữ thường TRƯỚC khi kiểm tra định dạng email.
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Email không hợp lệ." }));

export const RegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Họ tên phải có ít nhất 2 ký tự." })
    .max(100, { error: "Họ tên quá dài." }),
  email: emailField,
  password: z
    .string()
    .min(8, { error: "Mật khẩu phải có ít nhất 8 ký tự." })
    .max(72, { error: "Mật khẩu tối đa 72 ký tự." })
    .regex(/[a-zA-Z]/, { error: "Mật khẩu phải có ít nhất một chữ cái." })
    .regex(/[0-9]/, { error: "Mật khẩu phải có ít nhất một chữ số." }),
  // ADMIN không bao giờ được tạo từ form đăng ký.
  role: z.enum(["TEACHER", "STUDENT"], { error: "Hãy chọn vai trò." }),
});

export const LoginSchema = z.object({
  email: emailField,
  password: z.string().min(1, { error: "Hãy nhập mật khẩu." }),
});

export type FormState =
  | {
      errors?: {
        name?: string[];
        email?: string[];
        password?: string[];
        role?: string[];
      };
      message?: string;
      /** Giữ lại giá trị đã nhập (trừ mật khẩu) vì React xóa form sau mỗi lần gửi. */
      values?: { name?: string; email?: string; role?: string };
    }
  | undefined;

export type SessionPayload = {
  userId: string;
  role: "TEACHER" | "STUDENT" | "ADMIN";
  expiresAt: Date;
};
