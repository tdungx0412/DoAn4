import { getCurrentUser } from "@/lib/dal";
import { buildTemplateWorkbook } from "@/lib/question-import-xlsx";
import { XLSX_MIME } from "@/lib/spreadsheet";

/** File Excel mẫu để nhập câu hỏi. Chỉ giáo viên tải được. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return new Response("Bạn không có quyền tải file này.", { status: 403 });
  }

  return new Response(Buffer.from(await buildTemplateWorkbook()), {
    headers: {
      "Content-Type": XLSX_MIME,
      "Content-Disposition": 'attachment; filename="mau-nhap-cau-hoi.xlsx"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
