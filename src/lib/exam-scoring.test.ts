import { describe, expect, it } from "vitest";
import { distributeEvenly, moveItem, parsePoints, totalPoints } from "./exam-scoring";

describe("totalPoints", () => {
  it("cộng chính xác, không dính lỗi số thực", () => {
    expect(totalPoints([0.1, 0.2])).toBe(0.3);
    expect(totalPoints([0.25, 0.25, 0.5])).toBe(1);
    expect(totalPoints([])).toBe(0);
  });
});

describe("distributeEvenly", () => {
  it("chia đều khi chia hết", () => {
    expect(distributeEvenly(4)).toEqual([2.5, 2.5, 2.5, 2.5]);
    expect(distributeEvenly(10)).toEqual(Array(10).fill(1));
  });
  it("luôn cho tổng đúng bằng 10 kể cả khi không chia hết", () => {
    for (const n of [1, 3, 6, 7, 9, 11, 13, 22, 40, 50, 97]) {
      const parts = distributeEvenly(n);
      expect(parts).toHaveLength(n);
      expect(totalPoints(parts)).toBe(10);
      // tối đa 2 chữ số thập phân (so với sai số số thực, không so bằng tuyệt đối)
      for (const p of parts) expect(Math.abs(p * 100 - Math.round(p * 100))).toBeLessThan(1e-9);
    }
  });
  it("phần dư dồn vào các câu cuối", () => {
    expect(distributeEvenly(3)).toEqual([3.33, 3.33, 3.34]);
  });
  it("hỗ trợ tổng điểm khác 10", () => {
    expect(totalPoints(distributeEvenly(7, 100))).toBe(100);
  });
  it("không có câu thì trả mảng rỗng, đầu vào sai cũng không lỗi", () => {
    expect(distributeEvenly(0)).toEqual([]);
    expect(distributeEvenly(-2)).toEqual([]);
    expect(distributeEvenly(2.5)).toEqual([]);
  });
});

describe("parsePoints", () => {
  it("nhận số hợp lệ, chấp nhận dấu phẩy", () => {
    expect(parsePoints("1")).toBe(1);
    expect(parsePoints("0,25")).toBe(0.25);
    expect(parsePoints(" 2.5 ")).toBe(2.5);
    expect(parsePoints(".5")).toBe(0.5);
    expect(parsePoints("100")).toBe(100);
  });
  it("từ chối 0, âm, quá lớn, quá 2 chữ số thập phân, không phải số", () => {
    for (const bad of ["0", "0.00", "-1", "100.5", "101", "1.234", "abc", "", "1e2", "1,2,3", "1.", "Infinity"]) {
      expect(parsePoints(bad)).toBeNull();
    }
  });
});

describe("moveItem", () => {
  const list = ["a", "b", "c"];
  it("đổi chỗ lên và xuống", () => {
    expect(moveItem(list, 1, "up")).toEqual(["b", "a", "c"]);
    expect(moveItem(list, 1, "down")).toEqual(["a", "c", "b"]);
  });
  it("ở mép hoặc chỉ số sai thì giữ nguyên và không sửa mảng gốc", () => {
    expect(moveItem(list, 0, "up")).toEqual(list);
    expect(moveItem(list, 2, "down")).toEqual(list);
    expect(moveItem(list, 9, "up")).toEqual(list);
    expect(moveItem(list, -1, "down")).toEqual(list);
    expect(list).toEqual(["a", "b", "c"]);
  });
});
