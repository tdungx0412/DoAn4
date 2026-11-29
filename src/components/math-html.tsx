/**
 * Hiển thị HTML công thức ĐÃ DỰNG SẴN ở máy chủ bằng renderMathToHtml (src/lib/math-html.ts).
 * File này cố ý KHÔNG import KaTeX, để trang làm bài của học sinh không phải tải thư viện đó xuống trình duyệt.
 * Chỉ truyền vào chuỗi do renderMathToHtml tạo ra (đã thoát ký tự phần chữ thường), không bao giờ chuỗi khác.
 */
export function MathHtml({ html, className }: { html: string; className?: string }) {
  return <span className={className} style={{ whiteSpace: "pre-wrap" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
