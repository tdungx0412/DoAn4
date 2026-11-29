import katex from "katex";
import { splitMath } from "@/lib/math-split";

// Dựng văn bản có công thức ($...$, $$...$$) thành HTML. Dùng ở MÁY CHỦ cho trang làm bài, để trình duyệt của học sinh
// không phải tải thư viện KaTeX (~265 KB) chỉ để vẽ lại công thức đã biết trước. Trang soạn câu hỏi vẫn dùng KaTeX ở
// trình duyệt vì cần xem trước ngay khi gõ.

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Thoát ký tự HTML cho phần chữ thường: nội dung do giáo viên nhập không chèn được thẻ HTML hay script. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/**
 * Văn bản -> HTML. Phần chữ thường được thoát ký tự; chỉ kết quả của KaTeX (đã tự lọc, trust: false) là HTML thật.
 * Công thức sai cú pháp thì hiện nguyên mã, không làm hỏng trang.
 */
export function renderMathToHtml(text: string): string {
  return splitMath(text)
    .map((seg) => {
      if (seg.type === "text") return escapeHtml(seg.value);
      const html = katex.renderToString(seg.value, {
        displayMode: seg.type === "display",
        throwOnError: false,
        trust: false,
        output: "htmlAndMathml",
      });
      return seg.type === "display" ? `<span class="my-2 block overflow-x-auto">${html}</span>` : html;
    })
    .join("");
}
