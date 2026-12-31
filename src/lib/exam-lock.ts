import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Khóa dòng của đề trong giao dịch (SELECT ... FOR UPDATE): các thao tác thay đổi danh sách câu của đề và thao tác
 * GIAO đề đều phải khóa dòng này trước, nên chúng xếp hàng với nhau thay vì chạy chen nhau:
 *  - hai lần "thêm câu" cùng lúc không còn tính trùng số thứ tự;
 *  - đang thêm câu mà đề vừa được giao thì thao tác thêm thấy đề đã khóa và dừng (không sửa đề đã giao).
 * Trả về false nếu đề không tồn tại.
 */
export async function lockExamRow(tx: Prisma.TransactionClient, examId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM Exam WHERE id = ${examId} FOR UPDATE`;
  return rows.length > 0;
}
