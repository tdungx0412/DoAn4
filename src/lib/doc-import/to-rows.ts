// Đổi các câu giáo viên đã chọn ở bước xem trước thành các dòng giống file Excel mẫu,
// để bước xác nhận chạy lại đúng bộ kiểm tra của luồng Excel (parseImportRows). Hàm thuần.
import { TEMPLATE_HEADER } from "@/lib/question-import";
import type { Letter } from "./types";

export type ConfirmItem = { number: number; content: string; options: Record<Letter, string>; answer: Letter };

/** "$" trong đề tự gõ là ký hiệu tiền, không phải công thức: đổi thành "\$" (chữ "$" thường). "\$" đã có giữ nguyên. */
export function escapeDollar(text: string): string {
  return text.replace(/\\?\$/g, "\\$");
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Khóa trùng của câu chọn 1 đáp án nhập từ Word/PDF: nội dung VÀ 4 phương án (dạng đã lưu, tức "$" đã đổi).
 * Đề tự gõ hay có hai câu cùng lời dẫn ("Chọn phương án đúng nhất…") nhưng khác phương án: chỉ so nội dung
 * sẽ bỏ mất câu, tệ hơn là đề tạo kèm dùng nhầm câu có đáp án khác.
 */
export function docDuplicateKey(content: string, options: Record<Letter, string>): string {
  return ["SINGLE_CHOICE", content, options.A, options.B, options.C, options.D].map(norm).join("|");
}

export function itemsToRows(items: readonly ConfirmItem[]): string[][] {
  return [
    [...TEMPLATE_HEADER],
    ...items.map((it) => [
      "CHON1",
      escapeDollar(it.content),
      "Thông hiểu",
      "",
      escapeDollar(it.options.A),
      escapeDollar(it.options.B),
      escapeDollar(it.options.C),
      escapeDollar(it.options.D),
      it.answer,
      "",
    ]),
  ];
}
