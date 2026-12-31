import "server-only";
import nodemailer from "nodemailer";
import { readMailConfig } from "@/lib/mail-content";

export type MailResult = "sent" | "logged" | "skipped" | "failed";

type Mail = { to: string; subject: string; text: string; html: string };

/**
 * Gửi thư qua SMTP của Gmail (đăng nhập bằng "Mật khẩu ứng dụng", xem README).
 *  - Chưa cấu hình SMTP + bản phát triển: in nội dung thư ra console máy chủ để thử mà không cần gửi thật.
 *  - Chưa cấu hình SMTP + bản thật: không gửi, chỉ ghi cảnh báo (KHÔNG in nội dung vì có liên kết đặt lại).
 * Không bao giờ ném lỗi và không ghi mật khẩu SMTP ra log: người gọi không cần biết thư có đi được hay không.
 */
export async function sendMail(mail: Mail): Promise<MailResult> {
  const config = readMailConfig(process.env);
  if (!config) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[THƯ - chưa cấu hình SMTP nên không gửi thật]\nGửi tới: ${mail.to}\nTiêu đề: ${mail.subject}\n${mail.text}\n`);
      return "logged";
    }
    console.error("Chưa cấu hình SMTP_USER / SMTP_PASSWORD / APP_URL nên không gửi được thư.");
    return "skipped";
  }

  try {
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: config.user, pass: config.password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({ from: config.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    return "sent";
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Gửi thư thất bại (mã lỗi ${code}). Kiểm tra SMTP_USER, SMTP_PASSWORD (mật khẩu ứng dụng) trong .env.`);
    return "failed";
  }
}
