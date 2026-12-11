import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Header bảo mật áp dụng cho mọi trang.
// Chưa bật chính sách chặn script (script-src) vì Next.js dùng nhiều script nội tuyến, bật chặt cần
// nonce theo từng yêu cầu và dễ làm hỏng trang. Các chỉ thị dưới đây không cần nonce nên an toàn để bật ngay.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Không cho trang web bị nhúng vào khung của trang khác (chống clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: ["frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; "),
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Trang web không cần camera, micro, vị trí, thanh toán.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // HSTS chỉ có ý nghĩa qua HTTPS nên chỉ bật khi build bản chạy thật.
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  // Không tiết lộ công nghệ máy chủ qua header X-Powered-By.
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Mặc định 1 MB. File Word/PDF đề thi được tới 4 MB (kiểm tra lại trong action), cộng phần đóng gói của form.
      bodySizeLimit: "5mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
