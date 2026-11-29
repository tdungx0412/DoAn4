import { MathHtml } from "@/components/math-html";
import { renderMathToHtml } from "@/lib/math-html";

/**
 * Hiển thị văn bản có công thức: $x^2$ (trong dòng) và $$\frac{a}{b}$$ (riêng dòng).
 * Phần chữ thường được thoát ký tự nên không chèn được HTML; chỉ kết quả của KaTeX (trust: false) là HTML thật
 * (xem renderMathToHtml). Dùng ở trang máy chủ và trang soạn câu hỏi (cần xem trước ngay khi gõ).
 * Trang làm bài của học sinh dùng MathHtml với HTML dựng sẵn ở máy chủ thay cho component này.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  return <MathHtml html={renderMathToHtml(text)} className={className} />;
}
