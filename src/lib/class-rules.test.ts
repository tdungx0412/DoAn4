import { describe, expect, it } from "vitest";
import { canJoinClass, decideJoin, initialMemberStatus } from "./class-rules";
import { ClassSchema, JoinClassSchema } from "./class-schemas";

describe("canJoinClass", () => {
  it("chỉ nhận thành viên khi bật cho vào và chưa lưu trữ", () => {
    expect(canJoinClass({ joinEnabled: true, isArchived: false })).toBe(true);
    expect(canJoinClass({ joinEnabled: false, isArchived: false })).toBe(false);
    expect(canJoinClass({ joinEnabled: true, isArchived: true })).toBe(false);
  });
});

describe("initialMemberStatus", () => {
  it("tự duyệt thì APPROVED, ngược lại PENDING", () => {
    expect(initialMemberStatus(true)).toBe("APPROVED");
    expect(initialMemberStatus(false)).toBe("PENDING");
  });
});

describe("decideJoin", () => {
  it("học sinh mới: tạo thành viên theo cấu hình lớp", () => {
    expect(decideJoin({ autoApprove: true }, null)).toEqual({ kind: "create", status: "APPROVED" });
    expect(decideJoin({ autoApprove: false }, null)).toEqual({ kind: "create", status: "PENDING" });
  });
  it("đã là thành viên hoặc đang chờ thì không tạo lại", () => {
    expect(decideJoin({ autoApprove: true }, { status: "APPROVED" })).toEqual({ kind: "already-member" });
    expect(decideJoin({ autoApprove: true }, { status: "PENDING" })).toEqual({ kind: "already-pending" });
  });
});

describe("ClassSchema", () => {
  const base = { name: "12A1", autoApprove: true, joinEnabled: true };
  it("chấp nhận lớp hợp lệ, trường tùy chọn để trống thì bỏ qua", () => {
    const r = ClassSchema.safeParse({ ...base, schoolYear: "", subjectId: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.schoolYear).toBeUndefined();
      expect(r.data.subjectId).toBeUndefined();
    }
  });
  it("từ chối tên quá ngắn hoặc quá dài", () => {
    expect(ClassSchema.safeParse({ ...base, name: "A" }).success).toBe(false);
    expect(ClassSchema.safeParse({ ...base, name: "x".repeat(101) }).success).toBe(false);
  });
});

describe("JoinClassSchema", () => {
  it("chuẩn hóa mã trước khi kiểm tra độ dài", () => {
    const r = JoinClassSchema.safeParse({ code: " abc 234 " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.code).toBe("ABC234");
  });
  it("từ chối mã sai độ dài", () => {
    expect(JoinClassSchema.safeParse({ code: "ABC" }).success).toBe(false);
  });
});

describe("ClassSchema với trường vắng mặt", () => {
  it("coi null như không có giá trị", () => {
    const r = ClassSchema.safeParse({ name: "12A1", autoApprove: true, joinEnabled: true, schoolYear: null, subjectId: null });
    expect(r.success).toBe(true);
  });
});
