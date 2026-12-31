import { describe, expect, it } from "vitest";
import { isAnswered, parseAnswerInput } from "./answer-validate";
import { canKeepWorking, classifyAttempts, computeDeadline, decideStart, denyMessage, GRACE_MS, isExpired, remainingMs } from "./attempt-rules";
import { seededShuffle } from "./shuffle";

const t = (iso: string) => new Date(iso);

describe("canKeepWorking", () => {
  it("bài công khai (không thuộc lớp) luôn làm tiếp được", () => {
    expect(canKeepWorking(null, null)).toBe(true);
  });
  it("bài của lớp: chỉ thành viên đã duyệt mới lưu được tiếp", () => {
    expect(canKeepWorking("c1", "APPROVED")).toBe(true);
  });
  it("bị giáo viên xóa khỏi lớp (không còn dòng thành viên) hoặc quay về chờ duyệt thì dừng", () => {
    expect(canKeepWorking("c1", null)).toBe(false);
    expect(canKeepWorking("c1", "PENDING")).toBe(false);
  });
});

describe("classifyAttempts", () => {
  const deadline = t("2026-12-10T01:45:00Z");
  const open = { id: "a1", status: "IN_PROGRESS" as const, deadlineAt: deadline };
  it("lượt còn trong giờ thì làm tiếp được, không chốt", () => {
    const r = classifyAttempts([open], new Date(deadline.getTime() - 1000));
    expect(r.resumable?.id).toBe("a1");
    expect(r.toFinalize).toEqual([]);
  });
  it("đã qua hạn nhưng còn trong dung sai: CHƯA chốt (đáp án giây cuối còn lưu được), không làm tiếp được, và phải báo 'đang kết thúc' để không mở lượt mới chồng lên", () => {
    const r = classifyAttempts([open], new Date(deadline.getTime() + GRACE_MS));
    expect(r.resumable).toBeUndefined();
    expect(r.toFinalize).toEqual([]);
    expect(r.settling.map((a) => a.id)).toEqual(["a1"]);
  });
  it("đúng giờ hạn thì đã vào giai đoạn kết thúc", () => {
    const r = classifyAttempts([open], deadline);
    expect(r.resumable).toBeUndefined();
    expect(r.settling).toHaveLength(1);
  });
  it("quá hạn hẳn (qua dung sai) thì chốt", () => {
    const r = classifyAttempts([open], new Date(deadline.getTime() + GRACE_MS + 1));
    expect(r.toFinalize.map((a) => a.id)).toEqual(["a1"]);
    expect(r.settling).toEqual([]);
  });
  it("lượt đã nộp không bị đụng tới", () => {
    const r = classifyAttempts([{ id: "s", status: "SUBMITTED", deadlineAt: deadline }], new Date(deadline.getTime() + 999_999));
    expect(r.resumable).toBeUndefined();
    expect(r.toFinalize).toEqual([]);
    expect(r.settling).toEqual([]);
  });
  it("thông báo từ chối khi lượt trước vừa hết giờ", () => {
    expect(denyMessage("PREVIOUS_ENDING")).toMatch(/vài giây/);
  });
});

describe("computeDeadline", () => {
  const start = t("2026-12-10T01:00:00Z");
  it("không có giờ đóng thì bằng giờ bắt đầu cộng thời gian làm", () => {
    expect(computeDeadline(start, 45, null).toISOString()).toBe("2026-12-10T01:45:00.000Z");
  });
  it("bị chặn bởi giờ đóng nếu giờ đóng đến sớm hơn", () => {
    expect(computeDeadline(start, 45, t("2026-12-10T01:20:00Z")).toISOString()).toBe("2026-12-10T01:20:00.000Z");
  });
  it("giờ đóng xa hơn thì không ảnh hưởng", () => {
    expect(computeDeadline(start, 45, t("2026-12-31T00:00:00Z")).toISOString()).toBe("2026-12-10T01:45:00.000Z");
  });
});

describe("isExpired và remainingMs", () => {
  const deadline = t("2026-12-10T02:00:00Z");
  it("còn trong hạn hoặc trong dung sai thì chưa hết hạn hẳn", () => {
    expect(isExpired(deadline, t("2026-12-10T01:59:59Z"))).toBe(false);
    expect(isExpired(deadline, t("2026-12-10T02:00:00Z"))).toBe(false);
    expect(isExpired(deadline, new Date(deadline.getTime() + GRACE_MS))).toBe(false);
  });
  it("quá dung sai thì hết hạn", () => {
    expect(isExpired(deadline, new Date(deadline.getTime() + GRACE_MS + 1))).toBe(true);
  });
  it("thời gian còn lại không bao giờ âm", () => {
    expect(remainingMs(deadline, t("2026-12-10T01:59:00Z"))).toBe(60_000);
    expect(remainingMs(deadline, t("2026-12-10T03:00:00Z"))).toBe(0);
  });
});

describe("decideStart", () => {
  const now = t("2026-12-10T00:00:00Z");
  const open = { isActive: true, openAt: null, closeAt: null, classId: null, maxAttempts: 2 };
  const base = { assignment: open, membership: null, attemptsUsed: 0, hasResumable: false, now } as const;

  it("bài mở, chưa làm lần nào: bắt đầu lần 1", () => {
    expect(decideStart(base)).toEqual({ kind: "start", attemptNo: 1 });
  });
  it("đã dùng 1 trong 2 lần: bắt đầu lần 2", () => {
    expect(decideStart({ ...base, attemptsUsed: 1 })).toEqual({ kind: "start", attemptNo: 2 });
  });
  it("hết lượt thì từ chối", () => {
    expect(decideStart({ ...base, attemptsUsed: 2 })).toEqual({ kind: "deny", reason: "NO_ATTEMPTS_LEFT" });
  });
  it("có lượt dở thì làm tiếp, không tính thêm lượt dù đã dùng hết số lần", () => {
    expect(decideStart({ ...base, attemptsUsed: 2, hasResumable: true })).toEqual({ kind: "resume" });
  });
  it("bài chưa mở, đã đóng, tạm đóng thì từ chối kèm trạng thái", () => {
    expect(decideStart({ ...base, assignment: { ...open, openAt: t("2026-12-11T00:00:00Z") } })).toEqual({
      kind: "deny",
      reason: "NOT_OPEN",
      status: "SCHEDULED",
    });
    expect(decideStart({ ...base, assignment: { ...open, closeAt: t("2026-12-09T00:00:00Z") } })).toMatchObject({
      reason: "NOT_OPEN",
      status: "CLOSED",
    });
    expect(decideStart({ ...base, assignment: { ...open, isActive: false } })).toMatchObject({
      reason: "NOT_OPEN",
      status: "PAUSED",
    });
  });
  it("đóng bài thủ công không cắt ngang lượt đang làm dở", () => {
    expect(decideStart({ ...base, assignment: { ...open, isActive: false }, hasResumable: true })).toEqual({ kind: "resume" });
  });
  it("bài của lớp: chỉ thành viên đã duyệt được làm", () => {
    const cls = { ...open, classId: "c1" };
    expect(decideStart({ ...base, assignment: cls, membership: null })).toEqual({ kind: "deny", reason: "NOT_MEMBER" });
    expect(decideStart({ ...base, assignment: cls, membership: "PENDING" })).toEqual({ kind: "deny", reason: "PENDING_MEMBER" });
    expect(decideStart({ ...base, assignment: cls, membership: "APPROVED" })).toEqual({ kind: "start", attemptNo: 1 });
  });
  it("bị xóa khỏi lớp thì không làm tiếp lượt dở được", () => {
    expect(decideStart({ ...base, assignment: { ...open, classId: "c1" }, membership: null, hasResumable: true })).toEqual({
      kind: "deny",
      reason: "NOT_MEMBER",
    });
  });
  it("bài mở cho mọi người thì không cần thuộc lớp", () => {
    expect(decideStart({ ...base, membership: null }).kind).toBe("start");
  });
  it("mọi lý do từ chối đều có câu thông báo tiếng Việt", () => {
    for (const r of ["NOT_MEMBER", "PENDING_MEMBER", "NOT_OPEN", "NO_ATTEMPTS_LEFT"] as const) {
      expect(denyMessage(r, "CLOSED").length).toBeGreaterThan(5);
    }
    expect(denyMessage("NOT_OPEN", "SCHEDULED")).toContain("chưa đến giờ");
  });
});

describe("parseAnswerInput", () => {
  const single = { type: "SINGLE_CHOICE" as const, options: [{ id: "a" }, { id: "b" }] };
  const tf = { type: "TRUE_FALSE" as const, options: [{ id: "x" }, { id: "y" }, { id: "z" }, { id: "w" }] };
  const short = { type: "SHORT_ANSWER" as const, options: [] };

  it("chọn 1: nhận id thuộc câu, từ chối id lạ hoặc sai kiểu", () => {
    expect(parseAnswerInput(single, "a")).toEqual({ ok: true, selected: "a", textAnswer: null });
    expect(parseAnswerInput(single, "zzz")).toEqual({ ok: false });
    expect(parseAnswerInput(single, 1)).toEqual({ ok: false });
    expect(parseAnswerInput(single, { a: true })).toEqual({ ok: false });
    expect(parseAnswerInput(single, ["a"])).toEqual({ ok: false });
  });
  it("gửi null hoặc rỗng nghĩa là xóa đáp án", () => {
    for (const raw of [null, undefined, ""]) {
      expect(parseAnswerInput(single, raw)).toEqual({ ok: true, selected: null, textAnswer: null });
    }
    expect(parseAnswerInput(tf, {})).toEqual({ ok: true, selected: null, textAnswer: null });
    expect(parseAnswerInput(short, "   ")).toEqual({ ok: true, selected: null, textAnswer: null });
  });
  it("Đúng/Sai: nhận khóa thuộc câu với giá trị boolean, cho phép chọn dở dang", () => {
    expect(parseAnswerInput(tf, { x: true, y: false })).toEqual({ ok: true, selected: { x: true, y: false }, textAnswer: null });
  });
  it("Đúng/Sai: từ chối khóa lạ, giá trị không phải boolean, hoặc không phải object", () => {
    expect(parseAnswerInput(tf, { x: true, hack: true })).toEqual({ ok: false });
    expect(parseAnswerInput(tf, { x: "true" })).toEqual({ ok: false });
    expect(parseAnswerInput(tf, { x: 1 })).toEqual({ ok: false });
    expect(parseAnswerInput(tf, "x")).toEqual({ ok: false });
    expect(parseAnswerInput(tf, ["x"])).toEqual({ ok: false });
  });
  it("trả lời ngắn: cắt khoảng trắng, giới hạn độ dài, từ chối sai kiểu", () => {
    expect(parseAnswerInput(short, " -3,5 ")).toEqual({ ok: true, selected: null, textAnswer: "-3,5" });
    expect(parseAnswerInput(short, "1".repeat(21))).toEqual({ ok: false });
    expect(parseAnswerInput(short, 5)).toEqual({ ok: false });
    expect(parseAnswerInput(short, { a: 1 })).toEqual({ ok: false });
  });
  it("không cho khóa nguy hiểm kiểu __proto__ lọt qua", () => {
    const evil = JSON.parse('{"__proto__": true}');
    expect(parseAnswerInput(tf, evil)).toEqual({ ok: false });
  });
});

describe("isAnswered", () => {
  it("nhận biết câu đã làm theo từng dạng", () => {
    expect(isAnswered("SINGLE_CHOICE", "a", null)).toBe(true);
    expect(isAnswered("SINGLE_CHOICE", null, null)).toBe(false);
    expect(isAnswered("TRUE_FALSE", { x: false }, null)).toBe(true);
    expect(isAnswered("TRUE_FALSE", {}, null)).toBe(false);
    expect(isAnswered("SHORT_ANSWER", null, "5")).toBe(true);
    expect(isAnswered("SHORT_ANSWER", null, " ")).toBe(false);
  });
});

describe("seededShuffle", () => {
  const items = Array.from({ length: 12 }, (_, i) => i);
  it("cùng hạt giống luôn ra cùng thứ tự", () => {
    expect(seededShuffle(items, "attempt-1:q1")).toEqual(seededShuffle(items, "attempt-1:q1"));
  });
  it("là hoán vị của mảng gốc (không mất, không thêm phần tử) và không sửa mảng gốc", () => {
    const out = seededShuffle(items, "abc");
    expect([...out].sort((a, b) => a - b)).toEqual(items);
    expect(items).toEqual(Array.from({ length: 12 }, (_, i) => i));
  });
  it("hạt giống khác nhau cho nhiều thứ tự khác nhau", () => {
    const distinct = new Set(Array.from({ length: 30 }, (_, i) => seededShuffle(items, `seed-${i}`).join(",")));
    expect(distinct.size).toBeGreaterThan(25);
  });
  it("thật sự xáo trộn (không giữ nguyên thứ tự)", () => {
    const changed = Array.from({ length: 20 }, (_, i) => seededShuffle(items, `s${i}`).join(",") !== items.join(","));
    expect(changed.every(Boolean)).toBe(true);
  });
  it("mảng rỗng và một phần tử không lỗi", () => {
    expect(seededShuffle([], "x")).toEqual([]);
    expect(seededShuffle(["a"], "x")).toEqual(["a"]);
  });
});
