import { getCurrentUser } from "@/lib/dal";
import { getAssignmentResults } from "@/lib/gradebook";
import { buildAssignmentWorkbook } from "@/lib/gradebook-xlsx";
import { filenameSlug, XLSX_MIME } from "@/lib/spreadsheet";

/** Tải bảng điểm một bài giao ra file Excel. Chỉ chủ sở hữu của đề tải được. */
export async function GET(_request: Request, ctx: RouteContext<"/teacher/assignments/[id]/export">) {
  const { id } = await ctx.params;

  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return new Response("Bạn không có quyền tải file này.", { status: 403 });
  }

  // Trả null nếu bài giao không thuộc giáo viên này: người khác nhận 404 như không tồn tại.
  const data = await getAssignmentResults(user.id, id);
  if (!data) return new Response("Không tìm thấy bài giao.", { status: 404 });

  const bytes = await buildAssignmentWorkbook(data);
  const filename = `bang-diem-${filenameSlug(data.assignment.title)}-${data.assignment.code}.xlsx`;

  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": XLSX_MIME,
      // Tên file chỉ gồm chữ không dấu, số, gạch ngang nên không thể chèn thêm header hay đường dẫn.
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
