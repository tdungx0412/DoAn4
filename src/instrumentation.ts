import { checkEnv } from "@/lib/env-check";

// Chạy MỘT LẦN khi máy chủ Next.js khởi động.
export function register() {
  // Không kiểm tra lúc `next build` (lúc đó có thể chưa có file .env của môi trường chạy).
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;

  const production = process.env.NODE_ENV === "production";
  const problems = checkEnv(process.env, production);
  if (problems.length === 0) return;

  const message = ["Cấu hình chưa đúng:", ...problems.map((p) => `  - ${p}`)].join("\n");
  // Bản thật: dừng ngay để không chạy với cấu hình sai (ví dụ khóa bí mật yếu). Bản phát triển: chỉ cảnh báo.
  if (production) throw new Error(message);
  console.warn(`\n${message}\n`);
}
