import { describe, expect, it } from "vitest";
import { clientIp, formatWait, RateLimiter, tooManyMessage } from "./rate-limit";

const rule = { limit: 3, windowMs: 60_000 };

describe("RateLimiter", () => {
  it("cho phép đến đúng giới hạn rồi chặn", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 3; i++) {
      expect(rl.check("k", rule, 1000 + i).blocked).toBe(false);
      rl.record("k", rule, 1000 + i);
    }
    expect(rl.check("k", rule, 1010).blocked).toBe(true);
  });
  it("chặn kèm thời gian chờ chính xác (đến khi lần cũ nhất hết hạn)", () => {
    const rl = new RateLimiter();
    rl.record("k", rule, 0);
    rl.record("k", rule, 10_000);
    rl.record("k", rule, 20_000);
    expect(rl.check("k", rule, 30_000)).toEqual({ blocked: true, retryAfterMs: 30_000 });
  });
  it("hết cửa sổ thì được thử lại (cửa sổ trượt)", () => {
    const rl = new RateLimiter();
    rl.record("k", rule, 0);
    rl.record("k", rule, 10_000);
    rl.record("k", rule, 20_000);
    expect(rl.check("k", rule, 59_999).blocked).toBe(true);
    expect(rl.check("k", rule, 60_000).blocked).toBe(false); // lần ở mốc 0 đã trôi ra
  });
  it("consume: kiểm tra và ghi nhận cùng lúc, nên yêu cầu song song không cùng lọt qua", () => {
    const rl = new RateLimiter();
    // Mô phỏng 10 yêu cầu đến cùng lúc, trước khi bất kỳ yêu cầu nào xử lý xong.
    const gates = Array.from({ length: 10 }, () => rl.consume("k", rule, 1000));
    expect(gates.filter((g) => !g.blocked)).toHaveLength(3);
    expect(gates.filter((g) => g.blocked)).toHaveLength(7);
    expect(gates[9].ticket).toBeNull();
  });
  it("release: lần thử thành công được hoàn lại, không tính là thất bại", () => {
    const rl = new RateLimiter();
    const a = rl.consume("k", rule, 1000);
    rl.consume("k", rule, 1001);
    rl.release("k", a.ticket);
    rl.consume("k", rule, 1002);
    expect(rl.check("k", rule, 1003).blocked).toBe(false); // còn 2 lần, chưa tới 3
    rl.release("k", null); // ticket rỗng (bị chặn) thì không làm gì
    rl.release("khac", 5); // khóa không có thì không lỗi
    expect(rl.check("k", rule, 1003).blocked).toBe(false);
  });
  it("các khóa độc lập với nhau", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 3; i++) rl.record("a", rule, 1);
    expect(rl.check("a", rule, 2).blocked).toBe(true);
    expect(rl.check("b", rule, 2).blocked).toBe(false);
  });
  it("reset xóa sạch lịch sử (đăng nhập thành công)", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 3; i++) rl.record("a", rule, 1);
    rl.reset("a");
    expect(rl.check("a", rule, 2).blocked).toBe(false);
  });
  it("kiểm tra không tự ghi nhận thêm lần thử", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 100; i++) rl.check("a", rule, 1);
    expect(rl.check("a", rule, 2).blocked).toBe(false);
  });
  it("bộ nhớ có giới hạn: quá nhiều khóa thì bỏ bớt", () => {
    const rl = new RateLimiter(50);
    for (let i = 0; i < 500; i++) rl.record(`k${i}`, rule, i);
    expect(rl.size).toBeLessThanOrEqual(50);
  });
  it("khóa đã hết hạn được dọn, không giữ mãi trong bộ nhớ", () => {
    const rl = new RateLimiter();
    rl.record("old", rule, 0);
    rl.check("old", rule, 120_000);
    expect(rl.size).toBe(0);
  });
});

describe("formatWait và tooManyMessage", () => {
  it("làm tròn lên, đổi sang phút khi từ 60 giây", () => {
    expect(formatWait(500)).toBe("1 giây");
    expect(formatWait(45_000)).toBe("45 giây");
    expect(formatWait(60_000)).toBe("1 phút");
    expect(formatWait(61_000)).toBe("2 phút");
    expect(formatWait(14 * 60_000 + 1)).toBe("15 phút");
    expect(formatWait(0)).toBe("1 giây");
  });
  it("thông báo có thời gian chờ", () => {
    expect(tooManyMessage(180_000)).toContain("3 phút");
  });
});

describe("clientIp", () => {
  const h = (m: Record<string, string>) => ({ get: (k: string) => m[k.toLowerCase()] ?? null });
  it("lấy địa chỉ đầu tiên trong x-forwarded-for", () => {
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });
  it("dùng x-real-ip khi không có x-forwarded-for, nhận IPv6", () => {
    expect(clientIp(h({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(h({ "x-forwarded-for": "2001:db8::1" }))).toBe("2001:db8::1");
  });
  it("từ chối giá trị lạ hoặc quá dài, dùng 'unknown'", () => {
    expect(clientIp(h({}))).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "<script>alert(1)</script>" }))).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "1".repeat(60) }))).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "a b" }))).toBe("unknown");
  });
});
