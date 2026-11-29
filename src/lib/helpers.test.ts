import { describe, expect, it } from "vitest";
import { checkUploadLength, detectImageKind, IMAGE_FILE_PATTERN, IMAGE_URL_PATTERN, MAX_IMAGE_BYTES, MULTIPART_OVERHEAD } from "./image-validate";
import { splitMath } from "./math-split";
import { isNumericAnswer, isShortAnswerCorrect, normalizeShortAnswer } from "./short-answer";

describe("short-answer", () => {
  it("chuẩn hóa dấu phẩy và khoảng trắng", () => {
    expect(normalizeShortAnswer("  -1,50 ")).toBe("-1.50");
  });
  it("nhận diện số", () => {
    for (const ok of ["12", "-3,5", "+2", "0.25", ".5", " 7 "]) expect(isNumericAnswer(ok)).toBe(true);
    for (const bad of ["", "abc", "1,2,3", "1e5", "--1", "1/2"]) expect(isNumericAnswer(bad)).toBe(false);
  });
  it("so khớp theo giá trị số", () => {
    expect(isShortAnswerCorrect("1,5", "1.50")).toBe(true);
    expect(isShortAnswerCorrect("+2", "2")).toBe(true);
    expect(isShortAnswerCorrect("0.30", "0,3")).toBe(true);
    expect(isShortAnswerCorrect("-2", "2")).toBe(false);
    expect(isShortAnswerCorrect("", "2")).toBe(false);
    expect(isShortAnswerCorrect("2", "")).toBe(false);
  });
  it("đáp án không phải số thì so chuỗi không phân biệt hoa thường", () => {
    expect(isShortAnswerCorrect("Abc", "abc")).toBe(true);
    expect(isShortAnswerCorrect("abd", "abc")).toBe(false);
  });
});

describe("splitMath", () => {
  it("tách chữ, công thức trong dòng và công thức riêng dòng", () => {
    expect(splitMath("Cho $x^2$ và $$\\frac{1}{2}$$ xong")).toEqual([
      { type: "text", value: "Cho " },
      { type: "inline", value: "x^2" },
      { type: "text", value: " và " },
      { type: "display", value: "\\frac{1}{2}" },
      { type: "text", value: " xong" },
    ]);
  });
  it("văn bản không có công thức giữ nguyên", () => {
    expect(splitMath("Không có công thức")).toEqual([{ type: "text", value: "Không có công thức" }]);
    expect(splitMath("")).toEqual([]);
  });
  it("\\$ là dấu đô la thường, không mở công thức", () => {
    expect(splitMath("Giá \\$5 và \\$6")).toEqual([{ type: "text", value: "Giá $5 và $6" }]);
  });
  it("$ lẻ không đóng thì giữ là chữ", () => {
    expect(splitMath("Chỉ có $ một dấu")).toEqual([{ type: "text", value: "Chỉ có $ một dấu" }]);
  });
  it("công thức trong dòng không kéo dài qua nhiều dòng", () => {
    const out = splitMath("a $x\ny$ b");
    expect(out.every((s) => s.type === "text")).toBe(true);
  });
});

describe("detectImageKind", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  it("nhận ra PNG, JPEG, WebP theo nội dung", () => {
    expect(detectImageKind(png)?.ext).toBe("png");
    expect(detectImageKind(jpg)?.ext).toBe("jpg");
    expect(detectImageKind(webp)?.ext).toBe("webp");
  });
  it("từ chối file giả ảnh (HTML, SVG, GIF, rỗng)", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(detectImageKind(enc("<html><script>alert(1)</script>"))).toBeNull();
    expect(detectImageKind(enc("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(detectImageKind(enc("GIF89a"))).toBeNull();
    expect(detectImageKind(new Uint8Array([]))).toBeNull();
  });
  it("RIFF không phải WebP (ví dụ WAV) bị từ chối", () => {
    const wav = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45]);
    expect(detectImageKind(wav)).toBeNull();
  });
});

describe("checkUploadLength", () => {
  it("thiếu Content-Length (gửi kiểu chunked) thì từ chối, không đọc body", () => {
    expect(checkUploadLength(null)).toBe("missing");
    expect(checkUploadLength("")).toBe("missing");
    expect(checkUploadLength("abc")).toBe("missing");
    expect(checkUploadLength("-1")).toBe("missing");
  });
  it("đúng giới hạn thì nhận, vượt một byte thì quá lớn", () => {
    expect(checkUploadLength("1000")).toBe("ok");
    expect(checkUploadLength(String(MAX_IMAGE_BYTES + MULTIPART_OVERHEAD))).toBe("ok");
    expect(checkUploadLength(String(MAX_IMAGE_BYTES + MULTIPART_OVERHEAD + 1))).toBe("too-large");
    expect(checkUploadLength("99999999999999999999")).toBe("too-large");
  });
});

describe("mẫu đường dẫn ảnh", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  it("chỉ nhận UUID + đuôi cho phép", () => {
    expect(IMAGE_URL_PATTERN.test(`/api/uploads/${id}.png`)).toBe(true);
    expect(IMAGE_FILE_PATTERN.test(`${id}.webp`)).toBe(true);
    expect(IMAGE_FILE_PATTERN.test(`${id}.svg`)).toBe(false);
    expect(IMAGE_FILE_PATTERN.test(`../${id}.png`)).toBe(false);
    expect(IMAGE_FILE_PATTERN.test(`${id}.png/../x`)).toBe(false);
    expect(IMAGE_URL_PATTERN.test(`/api/uploads/${id}.png?x=1`)).toBe(false);
  });
});
