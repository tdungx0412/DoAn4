import { getCurrentUser } from "@/lib/dal";
import { getClassResults } from "@/lib/gradebook";
import { buildClassWorkbook } from "@/lib/gradebook-xlsx";
import { filenameSlug, XLSX_MIME } from "@/lib/spreadsheet";

/** Tải bảng điểm cả lớp ra file Excel. Chỉ giáo viên chủ nhiệm lớp tải được. */
export async function GET(_request: Request, ctx: RouteContext<"/teacher/classes/[id]/export">) {
  const { id } = await ctx.params;

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return new Response("Bạn không có quyền tải file này.", { status: 403 });
  }

  const data = await getClassResults(user.id, id);
  if (!data) return new Response("Không tìm thấy lớp.", { status: 404 });

  const bytes = await buildClassWorkbook(data.class.name, data.columns, data.book);
  const filename = `bang-diem-lop-${filenameSlug(data.class.name, "lop")}.xlsx`;

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": XLSX_MIME,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
