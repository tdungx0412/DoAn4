import { describe, expect, it } from "vitest";
import { avatarFileFromUrl, avatarUrlOf, checkAvatarBytes, initialOf, MAX_AVATAR_BYTES } from "./avatar-rules";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPG = [0xff, 0xd8, 0xff, 0xe0];
const bytes = (head: number[], total = head.length) => {
  const b = new Uint8Array(total);
  b.set(head);
  return b;
};

describe("checkAvatarBytes", () => {
  it("nhận PNG và JPG theo nội dung thật", () => {
    expect(checkAvatarBytes(bytes(PNG, 100))).toEqual({ ok: true, ext: "png" });
    expect(checkAvatarBytes(bytes(JPG, 100))).toEqual({ ok: true, ext: "jpg" });
  });
  it("từ chối file rỗng", () => {
    expect(checkAvatarBytes(new Uint8Array(0)).ok).toBe(false);
  });
  it("từ chối file không phải ảnh (kể cả SVG và HTML giả ảnh)", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(checkAvatarBytes(enc("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")).ok).toBe(false);
    expect(checkAvatarBytes(enc("<html><script>alert(1)</script></html>")).ok).toBe(false);
  });
  it("từ chối ảnh quá lớn, nhận ảnh đúng ngưỡng", () => {
    expect(checkAvatarBytes(bytes(PNG, MAX_AVATAR_BYTES)).ok).toBe(true);
    expect(checkAvatarBytes(bytes(PNG, MAX_AVATAR_BYTES + 1)).ok).toBe(false);
  });
});

describe("avatarUrlOf / avatarFileFromUrl", () => {
  const name = "123e4567-e89b-12d3-a456-426614174000.jpg";
  it("khứ hồi đúng", () => {
    expect(avatarUrlOf(name)).toBe(`/api/avatars/${name}`);
    expect(avatarFileFromUrl(avatarUrlOf(name))).toBe(name);
  });
  it("chỉ nhận đường dẫn ảnh đại diện do hệ thống sinh", () => {
    for (const bad of [null, "", "/api/uploads/" + name, "/api/avatars/../x.jpg", "/api/avatars/abc.jpg", "https://x.vn/a.jpg", `/api/avatars/${name}?x=1`]) {
      expect(avatarFileFromUrl(bad), String(bad)).toBeNull();
    }
  });
});

describe("initialOf", () => {
  it("lấy chữ cái đầu của tên cuối, viết hoa theo tiếng Việt", () => {
    expect(initialOf("Trần Trung Dũng")).toBe("D");
    expect(initialOf("  nguyễn thị ánh ")).toBe("Á");
  });
  it("tên rỗng thì dấu hỏi", () => {
    expect(initialOf("   ")).toBe("?");
  });
});
