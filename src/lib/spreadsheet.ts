// Ký tự điều khiển không hợp lệ trong XML (tab, xuống dòng, xuống dòng kiểu Windows được giữ lại).
const XML_ILLEGAL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

// Ô bắt đầu bằng các ký tự này có thể bị bảng tính hiểu là CÔNG THỨC (OWASP: CSV/formula injection).
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Làm sạch chữ do NGƯỜI DÙNG nhập (tên học sinh, tên đề...) trước khi ghi vào file Excel.
 * Tên học sinh tự đặt khi đăng ký, nên một học sinh có thể đặt tên là `=HYPERLINK("http://xau.example","bấm")`
 * để giáo viên mở file là bị dẫn đi hoặc chạy công thức. Ô như vậy được thêm dấu nháy đơn ở đầu để thành chữ thường.
 */
export function safeCell(value: string | null | undefined): string {
  const text = (value ?? "").replace(XML_ILLEGAL, "");
  return FORMULA_START.test(text) ? `'${text}` : text;
}

/** Tên file an toàn, chỉ gồm chữ không dấu, số, dấu gạch ngang. */
export function filenameSlug(input: string, fallback = "bang-diem"): string {
  const slug = input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || fallback;
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
