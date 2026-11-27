import katex from "katex";
import { splitMath } from "@/lib/math-split";

/**
 * Hiển thị văn bản có công thức: $x^2$ (trong dòng) và $$\frac{a}{b}$$ (riêng dòng).
 * Phần chữ thường được React tự thoát ký tự nên không chèn được HTML.
 * Chỉ kết quả của KaTeX (đã tự lọc, trust: false) mới được chèn dạng HTML.
 */
export function MathText({ text, className }: { text: string; className?: string }) {
  const segments = splitMath(text);

  return (
    <span className={className} style={{ whiteSpace: "pre-wrap" }}>
      {segments.map((seg, i) => {
        if (seg.type === "text") return <span key={i}>{seg.value}</span>;
        const html = katex.renderToString(seg.value, {
          displayMode: seg.type === "display",
          throwOnError: false, // công thức sai thì hiện nguyên mã, không làm hỏng trang
          trust: false,
          output: "htmlAndMathml",
        });
        return (
          <span
            key={i}
            className={seg.type === "display" ? "my-2 block overflow-x-auto" : undefined}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}
