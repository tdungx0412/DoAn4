import * as z from "zod";

// Cắt khoảng trắng và đổi chữ thường TRƯỚC khi kiểm tra định dạng email.
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Email không hợp lệ." }));

// Quy tắc mật khẩu dùng chung cho đăng ký và đổi mật khẩu.
export const passwordField = z
  .string()
  .min(8, { error: "Mật khẩu phải có ít nhất 8 ký tự." })
  .max(72, { error: "Mật khẩu tối đa 72 ký tự." })
  .regex(/[a-zA-Z]/, { error: "Mật khẩu phải có ít nhất một chữ cái." })
  .regex(/[0-9]/, { error: "Mật khẩu phải có ít nhất một chữ số." });

export const RegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Họ tên phải có ít nhất 2 ký tự." })
    .max(100, { error: "Họ tên quá dài." }),
  email: emailField,
  password: passwordField,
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

export const ProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Họ tên phải có ít nhất 2 ký tự." })
    .max(100, { error: "Họ tên quá dài." }),
});

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "Hãy nhập mật khẩu hiện tại." }),
    newPassword: passwordField,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], error: "Mật khẩu nhập lại không khớp." })
  .refine((d) => d.newPassword !== d.currentPassword, { path: ["newPassword"], error: "Mật khẩu mới phải khác mật khẩu hiện tại." });

export type AccountFormState =
  | { errors?: Record<string, string[]>; message?: string; ok?: boolean; values?: { name?: string } }
  | undefined;
