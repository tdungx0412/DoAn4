export type Rule = { limit: number; windowMs: number };

export type BlockState = { blocked: boolean; retryAfterMs: number };

/**
 * Giới hạn số lần thử theo "cửa sổ trượt": một khóa (ví dụ email, địa chỉ IP) chỉ được thất bại tối đa
 * `limit` lần trong `windowMs`; quá thì bị chặn đến khi lần thất bại cũ nhất trôi ra khỏi cửa sổ.
 *
 * GIỚI HẠN: dữ liệu nằm trong BỘ NHỚ của tiến trình máy chủ. Chạy một máy chủ (npm start) thì hiệu quả;
 * trên Vercel mỗi tiến trình serverless có bộ nhớ riêng nên chỉ giảm bớt chứ không chặn tuyệt đối.
 * Muốn chặt hơn khi deploy thì chuyển sang lưu trong CSDL hoặc dịch vụ ngoài (xem Giai đoạn 7).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private readonly maxKeys = 10_000) {}

  private recent(key: string, rule: Rule, now: number): number[] {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < rule.windowMs);
    if (list.length === 0) this.hits.delete(key);
    else this.hits.set(key, list);
    return list;
  }

  /** Khóa này đang bị chặn không (chưa ghi nhận thêm lần thử nào). */
  check(key: string, rule: Rule, now: number = Date.now()): BlockState {
    const list = this.recent(key, rule, now);
    if (list.length < rule.limit) return { blocked: false, retryAfterMs: 0 };
    return { blocked: true, retryAfterMs: Math.max(0, list[0] + rule.windowMs - now) };
  }

  /** Ghi nhận một lần thất bại (hoặc một lần thử, tùy cách dùng). */
  record(key: string, rule: Rule, now: number = Date.now()): void {
    const list = this.recent(key, rule, now);
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > this.maxKeys) this.evict(rule, now);
  }

  /**
   * Kiểm tra VÀ ghi nhận một lần thử trong cùng một bước (đồng bộ, không có `await` ở giữa).
   * Dùng thay cho `check` rồi mới `record` sau khi xử lý xong: cách cũ để hở một khoảng (lúc đang băm mật khẩu,
   * truy vấn CSDL) mà hàng trăm yêu cầu gửi CÙNG LÚC đều đọc thấy "chưa bị chặn" và cùng lọt qua.
   * Bị chặn thì không ghi nhận gì. Không bị chặn thì trả `ticket` để `release` nếu lần thử hóa ra hợp lệ.
   */
  consume(key: string, rule: Rule, now: number = Date.now()): BlockState & { ticket: number | null } {
    const gate = this.check(key, rule, now);
    if (gate.blocked) return { ...gate, ticket: null };
    this.record(key, rule, now);
    return { ...gate, ticket: now };
  }

  /** Hoàn lại một lần thử đã `consume` (lần thử thành công thì không tính là thất bại). */
  release(key: string, ticket: number | null): void {
    if (ticket === null) return;
    const list = this.hits.get(key);
    if (!list) return;
    const i = list.lastIndexOf(ticket);
    if (i !== -1) list.splice(i, 1);
    if (list.length === 0) this.hits.delete(key);
  }

  /** Xóa lịch sử của khóa (ví dụ khi đăng nhập thành công). */
  reset(key: string): void {
    this.hits.delete(key);
  }

  /** Khi quá nhiều khóa: bỏ các khóa đã hết hạn, vẫn quá nhiều thì bỏ khóa cũ nhất. Giữ bộ nhớ có giới hạn. */
  private evict(rule: Rule, now: number): void {
    for (const [key, list] of this.hits) {
      if (list.every((t) => now - t >= rule.windowMs)) this.hits.delete(key);
    }
    while (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }

  get size(): number {
    return this.hits.size;
  }
}

/** "3 phút", "45 giây": làm tròn LÊN để không báo thiếu thời gian chờ. */
export function formatWait(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return `${seconds} giây`;
  return `${Math.ceil(seconds / 60)} phút`;
}

/** Địa chỉ IP của người gọi từ các header của proxy; không hợp lệ thì trả "unknown". */
export function clientIp(headers: { get(name: string): string | null }): string {
  const candidates = [headers.get("x-forwarded-for")?.split(",")[0], headers.get("x-real-ip")];
  for (const c of candidates) {
    const v = c?.trim();
    // Chỉ nhận ký tự có thể có trong IPv4/IPv6, độ dài hợp lý (tránh nhét chuỗi lạ làm khóa).
    if (v && v.length <= 45 && /^[0-9a-fA-F:.]+$/.test(v)) return v;
  }
  return "unknown";
}

// Một bộ giới hạn dùng chung cho cả tiến trình (globalThis để không bị tạo lại khi `next dev` nạp lại module).
const globalForLimiter = globalThis as unknown as { __rateLimiter?: RateLimiter };
export const limiter = globalForLimiter.__rateLimiter ?? new RateLimiter();
globalForLimiter.__rateLimiter = limiter;

// Các luật dùng trong ứng dụng.
export const RULES = {
  /** Mỗi email: thất bại quá 10 lần trong 15 phút thì chặn (chống đoán mật khẩu một tài khoản). */
  loginEmail: { limit: 10, windowMs: 15 * 60_000 },
  /** Mỗi IP: thất bại quá 40 lần trong 15 phút (chống thử nhiều tài khoản từ một nguồn). */
  loginIp: { limit: 40, windowMs: 15 * 60_000 },
  /** Mỗi IP: tối đa 10 lần đăng ký trong 1 giờ (chống tạo tài khoản hàng loạt). */
  register: { limit: 10, windowMs: 60 * 60_000 },
  /** Mỗi người dùng: nhập sai mật khẩu hiện tại quá 5 lần trong 15 phút khi đổi mật khẩu (chống người khác cầm máy đang đăng nhập dò mật khẩu). */
  passwordChange: { limit: 5, windowMs: 15 * 60_000 },
  /** Quên mật khẩu, mỗi email: tối đa 3 yêu cầu/giờ (tính cả email không tồn tại; chống dùng chức năng này để gửi thư dồn vào hộp thư người khác). */
  resetEmail: { limit: 3, windowMs: 60 * 60_000 },
  /** Quên mật khẩu, mỗi IP: tối đa 10 yêu cầu/giờ. */
  resetIp: { limit: 10, windowMs: 60 * 60_000 },
  /** Đặt mật khẩu mới bằng mã trong thư, mỗi IP: tối đa 20 lần/15 phút (mã 256 bit không đoán được, giới hạn để chặn tải). */
  resetSubmit: { limit: 20, windowMs: 15 * 60_000 },
  /** Đổi/xóa ảnh đại diện, mỗi người: tối đa 10 lần/giờ (mỗi lần ghi một file lên ổ đĩa). */
  avatarChange: { limit: 10, windowMs: 60 * 60_000 },
  /** Mỗi học sinh: nhập sai mã lớp hoặc mã bài quá 15 lần trong 10 phút (chống dò mã). */
  codeGuess: { limit: 15, windowMs: 10 * 60_000 },
} as const satisfies Record<string, Rule>;

export function tooManyMessage(retryAfterMs: number): string {
  return `Bạn đã thử quá nhiều lần. Hãy đợi khoảng ${formatWait(retryAfterMs)} rồi thử lại.`;
}
