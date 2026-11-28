import { describe, expect, it } from "vitest";
import { describeTimeLeft, formatPoints } from "./format";

describe("describeTimeLeft", () => {
  it("dưới 1 phút", () => {
    expect(describeTimeLeft(0)).toBe("dưới 1 phút");
    expect(describeTimeLeft(59_999)).toBe("dưới 1 phút");
  });
  it("phút", () => {
    expect(describeTimeLeft(60_000)).toBe("1 phút");
    expect(describeTimeLeft(25 * 60_000 + 30_000)).toBe("25 phút");
    expect(describeTimeLeft(59 * 60_000)).toBe("59 phút");
  });
  it("giờ và phút", () => {
    expect(describeTimeLeft(60 * 60_000)).toBe("1 giờ");
    expect(describeTimeLeft((2 * 60 + 5) * 60_000)).toBe("2 giờ 5 phút");
    expect(describeTimeLeft((23 * 60 + 59) * 60_000)).toBe("23 giờ 59 phút");
  });
  it("ngày", () => {
    expect(describeTimeLeft(24 * 3600_000)).toBe("1 ngày");
    expect(describeTimeLeft(3.7 * 86400_000)).toBe("3 ngày");
  });
});

describe("formatPoints", () => {
  it("dùng dấu phẩy thập phân kiểu Việt Nam, tối đa 2 chữ số", () => {
    expect(formatPoints(2.5)).toBe("2,5");
    expect(formatPoints(10)).toBe("10");
    expect(formatPoints(0.25)).toBe("0,25");
    expect(formatPoints(6.666666)).toBe("6,67");
  });
});
