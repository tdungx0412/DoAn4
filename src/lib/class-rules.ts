export type MemberStatus = "PENDING" | "APPROVED";

type JoinableClass = { joinEnabled: boolean; isArchived: boolean };

/** Lớp có đang nhận thành viên mới không. */
export function canJoinClass(cls: JoinableClass): boolean {
  return cls.joinEnabled && !cls.isArchived;
}

/** Trạng thái ban đầu của học sinh khi vào lớp. */
export function initialMemberStatus(autoApprove: boolean): MemberStatus {
  return autoApprove ? "APPROVED" : "PENDING";
}

export type JoinOutcome =
  | { kind: "create"; status: MemberStatus }
  | { kind: "already-member" }
  | { kind: "already-pending" };

/** Quyết định việc làm khi học sinh nhập mã lớp. */
export function decideJoin(
  cls: { autoApprove: boolean },
  existing: { status: MemberStatus } | null,
): JoinOutcome {
  if (existing?.status === "APPROVED") return { kind: "already-member" };
  if (existing?.status === "PENDING") return { kind: "already-pending" };
  return { kind: "create", status: initialMemberStatus(cls.autoApprove) };
}
