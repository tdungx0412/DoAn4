import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

// Các môn thi tốt nghiệp THPT có trắc nghiệm.
const SUBJECTS = [
  "Toán",
  "Vật lí",
  "Hóa học",
  "Sinh học",
  "Tiếng Anh",
  "Lịch sử",
  "Địa lí",
  "Giáo dục kinh tế và pháp luật",
  "Tin học",
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL trong .env");
  const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

  try {
    for (const name of SUBJECTS) {
      await db.subject.upsert({ where: { name }, update: {}, create: { name } });
    }
    console.log(`Đã nạp ${SUBJECTS.length} môn học.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
