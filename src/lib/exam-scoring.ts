const round2 = (n: number) => Math.round(n * 100) / 100;

/** Tổng điểm của đề (làm tròn 2 chữ số để tránh lỗi số thực như 0.1 + 0.2). */
export function totalPoints(points: number[]): number {
  return round2(points.reduce((sum, p) => sum + p, 0));
}

/**
 * Chia đều `total` điểm cho `count` câu, mỗi câu tối đa 2 chữ số thập phân
 * và tổng luôn đúng bằng `total` (phần dư chia dần cho các câu cuối).
 * Ví dụ 3 câu / 10 điểm -> [3.33, 3.33, 3.34].
 */
export function distributeEvenly(count: number, total = 10): number[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / count);
  const remainder = cents - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i >= count - remainder ? 1 : 0)) / 100);
}

export const MAX_QUESTION_POINTS = 100;

/**
 * Đọc điểm do người dùng gõ ("0,25", "1.5"). Hợp lệ khi > 0, ≤ 100, tối đa 2 chữ số thập phân.
 * Trả về null nếu không hợp lệ.
 */
export function parsePoints(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(text)) return null;
  const value = Number(text);
  if (!(value > 0) || value > MAX_QUESTION_POINTS) return null;
  return value;
}

/** Đổi chỗ phần tử `index` với phần tử liền trên/dưới. Không đổi gì nếu ở mép. */
export function moveItem<T>(items: readonly T[], index: number, direction: "up" | "down"): T[] {
  const target = direction === "up" ? index - 1 : index + 1;
  const copy = [...items];
  if (index < 0 || index >= copy.length || target < 0 || target >= copy.length) return copy;
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
