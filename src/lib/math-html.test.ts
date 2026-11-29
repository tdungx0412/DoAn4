import { describe, expect, it } from "vitest";
import { escapeHtml, renderMathToHtml } from "./math-html";

describe("renderMathToHtml", () => {
  it("phần chữ thường được thoát ký tự: không chèn được thẻ HTML hay script", () => {
    const html = renderMathToHtml(`<script>alert(1)</script> & "x" 'y' <img src=x onerror=alert(1)>`);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp;");
    expect(html).toContain("&quot;x&quot;");
    expect(html).toContain("&#39;y&#39;");
  });
  it("công thức trong dòng được KaTeX dựng thành HTML", () => {
    const html = renderMathToHtml("Đạo hàm của $x^2$ là");
    expect(html.startsWith("Đạo hàm của ")).toBe(true);
    expect(html).toContain('class="katex"');
    expect(html).not.toContain("katex-display");
  });
  it("công thức riêng dòng có khung cuộn ngang", () => {
    const html = renderMathToHtml("$$\frac{a}{b}$$");
    expect(html).toContain('<span class="my-2 block overflow-x-auto">');
    expect(html).toContain("katex-display");
  });
  it("lệnh nguy hiểm trong công thức không thành liên kết hay HTML thật (trust: false)", () => {
    const html = renderMathToHtml("$\href{javascript:alert(1)}{x}$ $\htmlId{a}{b}$");
    // Mã TeX gốc vẫn có trong thẻ <annotation> dưới dạng CHỮ, nhưng không có thuộc tính href hay id thật nào.
    expect(html).not.toMatch(/href=/);
    expect(html).not.toMatch(/\sid="a"/);
  });
  it("công thức sai cú pháp không làm lỗi trang", () => {
    expect(() => renderMathToHtml("$\frac{1$")).not.toThrow();
  });
  it("\$ là dấu đô la thường", () => {
    expect(renderMathToHtml("Giá \$5")).toBe("Giá $5");
  });
  it("escapeHtml", () => {
    expect(escapeHtml("a<b>&")).toBe("a&lt;b&gt;&amp;");
  });
});
