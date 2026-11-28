import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 3000;

/**
 * Kiểm tra máy chủ và cơ sở dữ liệu còn hoạt động không (cho nền tảng deploy hoặc người vận hành).
 * Công khai nhưng chỉ trả "ok" hoặc "error", không lộ chi tiết lỗi hay cấu hình.
 * Giới hạn 3 giây: CSDL hỏng thì trả lỗi nhanh chứ không treo theo thời gian chờ của bộ kết nối.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("Quá thời gian chờ kết nối cơ sở dữ liệu")), TIMEOUT_MS)),
    ]);
    return Response.json({ status: "ok" }, { headers });
  } catch (error) {
    console.error("Health check: lỗi kết nối cơ sở dữ liệu", error);
    return Response.json({ status: "error" }, { status: 503, headers });
  }
}
