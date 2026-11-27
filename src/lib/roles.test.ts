import { describe, expect, it } from "vitest";
import { canAccess, homePathForRole, requiredRoleForPath } from "./roles";

describe("homePathForRole", () => {
  it("chuyển mỗi vai trò về đúng trang chủ", () => {
    expect(homePathForRole("TEACHER")).toBe("/teacher");
    expect(homePathForRole("STUDENT")).toBe("/student");
    expect(homePathForRole("ADMIN")).toBe("/teacher");
  });
});

describe("requiredRoleForPath", () => {
  it("nhận ra khu vực giáo viên và học sinh", () => {
    expect(requiredRoleForPath("/teacher")).toBe("TEACHER");
    expect(requiredRoleForPath("/teacher/exams/1")).toBe("TEACHER");
    expect(requiredRoleForPath("/student")).toBe("STUDENT");
    expect(requiredRoleForPath("/student/classes")).toBe("STUDENT");
  });
  it("trả về null cho trang công khai và không nhầm tiền tố gần giống", () => {
    expect(requiredRoleForPath("/")).toBeNull();
    expect(requiredRoleForPath("/login")).toBeNull();
    expect(requiredRoleForPath("/teachers")).toBeNull();
    expect(requiredRoleForPath("/students-list")).toBeNull();
  });
});

describe("canAccess", () => {
  it("học sinh không vào được khu giáo viên và ngược lại", () => {
    expect(canAccess("STUDENT", "TEACHER")).toBe(false);
    expect(canAccess("TEACHER", "STUDENT")).toBe(false);
  });
  it("cùng vai trò thì vào được, ADMIN vào được khu giáo viên", () => {
    expect(canAccess("TEACHER", "TEACHER")).toBe(true);
    expect(canAccess("STUDENT", "STUDENT")).toBe(true);
    expect(canAccess("ADMIN", "TEACHER")).toBe(true);
    expect(canAccess("ADMIN", "STUDENT")).toBe(false);
  });
});
