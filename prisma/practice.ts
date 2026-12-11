/**
 * Nạp kho đề luyện tập công khai cho học sinh.
 *
 * Chạy:  npm run db:practice         (xóa kho đề cũ rồi nạp lại)
 *         npm run db:practice:clear   (chỉ xóa kho đề)
 *
 * Chỉ đụng tới tài khoản kho.de@demo.local. Từ chối chạy khi NODE_ENV=production.
 * Nếu học sinh thật (không phải @demo.local) đã làm hoặc luyện đề trong kho thì DỪNG, không xóa gì;
 * thêm --force để vẫn nạp lại (ví dụ: npm run db:practice -- --force), dữ liệu của các bạn đó sẽ mất.
 * Cần chạy npm run db:seed trước để có bảng môn học.
 */
import "dotenv/config";
import { db } from "../src/lib/db";
import { clearPractice, PRACTICE_OWNER_EMAIL, seedPractice } from "./practice-seed";

if (process.env.NODE_ENV === "production") {
  console.error("Từ chối chạy: script kho đề không được chạy khi NODE_ENV=production.");
  process.exit(1);
}

// Cùng mật khẩu demo với prisma/demo.ts (không import file đó vì nó tự chạy khi được import).
const DEMO_PASSWORD = "Demo@12345";

// Có học sinh thật đã làm/luyện trên kho đề thì script dừng; --force để vẫn xóa (mất dữ liệu của các bạn đó).
const force = process.argv.includes("--force");

async function main() {
  if (process.argv.includes("--clear")) {
    await clearPractice({ force });
    console.log("Đã xóa kho đề luyện tập.");
    return;
  }
  const { exams, questions } = await seedPractice(DEMO_PASSWORD, { force });
  console.log(`Đã nạp kho đề luyện tập: ${exams} đề, ${questions} câu (chủ sở hữu ${PRACTICE_OWNER_EMAIL}).`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => db.$disconnect());
