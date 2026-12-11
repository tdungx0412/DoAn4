import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy from "./proxy";

const BASE = "http://localhost:3000";
const req = (path: string, init: { method?: string; headers?: Record<string, string> } = {}) => new NextRequest(new URL(path, BASE), init);
const passesThrough = (res: Response) => res.headers.get("x-middleware-next") === "1";
const redirectsTo = (res: Response) => (res.status >= 300 && res.status < 400 ? new URL(res.headers.get("location")!).pathname : null);

describe("proxy (kiểm tra lạc quan theo cookie)", () => {
  it("chưa đăng nhập mở trang học sinh thì chuyển sang /login", async () => {
    expect(redirectsTo(await proxy(req("/student/practice")))).toBe("/login");
  });

  it("form POST thường (không phải Server Action) chưa đăng nhập vẫn bị chuyển sang /login", async () => {
    expect(redirectsTo(await proxy(req("/student/practice", { method: "POST" })))).toBe("/login");
  });

  it("lời gọi Server Action (POST có header next-action) được cho qua để chính action báo 'hết phiên'", async () => {
    const res = await proxy(req("/student/practice/abc/learn", { method: "POST", headers: { "next-action": "7f00aa" } }));
    expect(passesThrough(res)).toBe(true);
  });

  it("header next-action trên GET không được miễn kiểm tra", async () => {
    expect(redirectsTo(await proxy(req("/student/practice", { headers: { "next-action": "7f00aa" } })))).toBe("/login");
  });

  it("trang không thuộc /student, /teacher thì cho qua", async () => {
    expect(passesThrough(await proxy(req("/join")))).toBe(true);
  });
});
