import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Thiếu biến môi trường DATABASE_URL (xem .env.example)");
  }
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}

// Giữ một kết nối duy nhất khi chạy `next dev` (hot reload tạo lại module).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
