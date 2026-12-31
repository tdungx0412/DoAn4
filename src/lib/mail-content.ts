import { RESET_TOKEN_TTL_MS } from "@/lib/password-reset";

// Hàm thuần: đọc cấu hình gửi thư và dựng nội dung thư (không gửi gì), để test kỹ được.

export type MailConfig = { user: string; password: string; from: string; appUrl: string };

const PLACEHOLDER_PASSWORD = "mat-khau-ung-dung-16-ky-tu";

/** Cấu hình gửi thư Gmail. Trả về null khi chưa cấu hình đủ (khi đó không gửi thư thật). */
export function readMailConfig(env: Record<string, string | undefined>): MailConfig | null {
  const user = env.SMTP_USER?.trim();
  // Mật khẩu ứng dụng Google hiển thị thành 4 nhóm cách nhau bằng dấu cách; bỏ hết khoảng trắng.
  const password = env.SMTP_PASSWORD?.replace(/\s+/g, "");
  const appUrl = env.APP_URL?.trim().replace(/\/+$/, "");
  if (!user || !password || !appUrl) return null;
  if (password === PLACEHOLDER_PASSWORD) return null;
  if (!/^https?:\/\/.+/i.test(appUrl)) return null;
  const from = env.MAIL_FROM?.trim() || `Luyện thi THPT <${user}>`;
  return { user, password, from, appUrl };
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function buildResetEmail({ name, link }: { name: string; link: string }): { subject: string; text: string; html: string } {
  const minutes = Math.round(RESET_TOKEN_TTL_MS / 60_000);
  const subject = "Đặt lại mật khẩu - Luyện thi THPT";
  const text = [
    `Xin chào ${name},`,
    "",
    "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Mở liên kết dưới đây để chọn mật khẩu mới:",
    "",
    link,
    "",
    `Liên kết dùng được một lần và hết hạn sau ${minutes} phút.`,
    "Nếu không phải bạn yêu cầu, hãy bỏ qua thư này: mật khẩu của bạn vẫn giữ nguyên.",
  ].join("\n");

  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(link);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#0f172a;max-width:520px">
<p>Xin chào ${safeName},</p>
<p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
<p><a href="${safeLink}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">Đặt lại mật khẩu</a></p>
<p style="font-size:13px;color:#475569">Nếu nút không bấm được, hãy dán liên kết này vào trình duyệt:<br>${safeLink}</p>
<p style="font-size:13px;color:#475569">Liên kết dùng được một lần và hết hạn sau ${minutes} phút. Nếu không phải bạn yêu cầu, hãy bỏ qua thư này: mật khẩu của bạn vẫn giữ nguyên.</p>
</div>`;
  return { subject, text, html };
}
