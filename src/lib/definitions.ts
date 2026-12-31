import * as z from "zod";

// Cắt khoảng trắng và đổi chữ thường TRƯỚC khi kiểm tra định dạng email.
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Email không hợp lệ." }));

// bcrypt chỉ đọc 72 BYTE đầu của mật khẩu và bỏ phần còn lại: hai mật khẩu giống nhau ở 72 byte đầu sẽ băm ra cùng kết quả.
// Chữ tiếng Việt có dấu chiếm 2-3 byte, nên giới hạn phải tính theo byte UTF-8 chứ không theo số ký tự.
export const BCRYPT_MAX_BYTES = 72;
const PASSWORD_TOO_LONG = `Mật khẩu quá dài (tối đa ${BCRYPT_MAX_BYTES} byte; chữ có dấu chiếm 2-3 byte mỗi chữ).`;

// Quy tắc mật khẩu dùng chung cho đăng ký và đổi mật khẩu.
export const passwordField = z
  .string()
  .min(8, { error: "Mật khẩu phải có ít nhất 8 ký tự." })
  .refine((p) => new TextEncoder().encode(p).length <= BCRYPT_MAX_BYTES, { error: PASSWORD_TOO_LONG })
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

export const ForgotPasswordSchema = z.object({ email: emailField });

export const ResetPasswordSchema = z
  .object({
    token: z.string(),
    newPassword: passwordField,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], error: "Mật khẩu nhập lại không khớp." });

/** Trạng thái form quên mật khẩu / đặt lại mật khẩu. */
export type ResetFormState =
  | { errors?: Record<string, string[]>; message?: string; ok?: boolean; values?: { email?: string } }
  | undefined;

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
