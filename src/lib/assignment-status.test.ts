import { describe, expect, it } from "vitest";
import { assignmentStatus, canStartNow } from "./assignment-status";

const t = (iso: string) => new Date(iso);
const NOW = t("2026-12-10T00:00:00Z");

describe("assignmentStatus", () => {
  it("không đặt giờ thì luôn mở", () => {
    expect(assignmentStatus({ isActive: true, openAt: null, closeAt: null }, NOW)).toBe("OPEN");
  });
  it("trước giờ mở là chưa đến giờ", () => {
    expect(assignmentStatus({ isActive: true, openAt: t("2026-12-11T00:00:00Z"), closeAt: null }, NOW)).toBe("SCHEDULED");
  });
  it("sau giờ đóng là đã đóng", () => {
    expect(assignmentStatus({ isActive: true, openAt: null, closeAt: t("2026-12-09T00:00:00Z") }, NOW)).toBe("CLOSED");
  });
  it("trong khoảng mở-đóng là đang mở", () => {
    expect(
      assignmentStatus({ isActive: true, openAt: t("2026-12-09T00:00:00Z"), closeAt: t("2026-12-11T00:00:00Z") }, NOW),
    ).toBe("OPEN");
  });
  it("đúng giờ mở thì mở, đúng giờ đóng thì đã đóng", () => {
    expect(assignmentStatus({ isActive: true, openAt: NOW, closeAt: null }, NOW)).toBe("OPEN");
    expect(assignmentStatus({ isActive: true, openAt: null, closeAt: NOW }, NOW)).toBe("CLOSED");
  });
  it("giáo viên tắt thủ công thì tạm đóng dù đang trong giờ", () => {
    expect(assignmentStatus({ isActive: false, openAt: null, closeAt: null }, NOW)).toBe("PAUSED");
    expect(
      assignmentStatus({ isActive: false, openAt: t("2026-12-09T00:00:00Z"), closeAt: t("2026-12-11T00:00:00Z") }, NOW),
    ).toBe("PAUSED");
  });
  it("tạm đóng mà đã quá giờ đóng thì là ĐÃ ĐÓNG (không kẹt ở tạm đóng mãi, để chế độ hiện đáp án sau khi đóng vẫn đến lúc mở)", () => {
    expect(assignmentStatus({ isActive: false, openAt: null, closeAt: t("2026-12-09T00:00:00Z") }, NOW)).toBe("CLOSED");
    expect(assignmentStatus({ isActive: false, openAt: null, closeAt: NOW }, NOW)).toBe("CLOSED");
  });
  it("tạm đóng khi chưa tới giờ mở vẫn là tạm đóng", () => {
    expect(assignmentStatus({ isActive: false, openAt: t("2026-12-11T00:00:00Z"), closeAt: null }, NOW)).toBe("PAUSED");
  });
});

describe("canStartNow", () => {
  it("chỉ cho làm khi đang mở", () => {
    expect(canStartNow({ isActive: true, openAt: null, closeAt: null }, NOW)).toBe(true);
    expect(canStartNow({ isActive: false, openAt: null, closeAt: null }, NOW)).toBe(false);
    expect(canStartNow({ isActive: true, openAt: null, closeAt: t("2026-12-01T00:00:00Z") }, NOW)).toBe(false);
    expect(canStartNow({ isActive: true, openAt: t("2026-12-20T00:00:00Z"), closeAt: null }, NOW)).toBe(false);
  });
});
