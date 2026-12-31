import { describe, expect, it } from "vitest";
import { buildLeaderboard, maskName, type LeaderboardAttempt } from "./leaderboard";

const T0 = new Date("2026-12-01T01:00:00Z").getTime();
const MIN = 60_000;

/** Lượt đã nộp: bắt đầu ở phút `start`, làm `minutes` phút. */
function sub(studentId: string, score: number | null, minutes: number, start = 0, name = `HS ${studentId}`, attemptNo = 1): LeaderboardAttempt {
  return {
    attemptNo,
    studentId,
    name,
    email: `${studentId}@t.local`,
    score,
    status: "SUBMITTED",
    startedAt: new Date(T0 + start * MIN),
    submittedAt: new Date(T0 + (start + minutes) * MIN),
  };
}

describe("ảnh đại diện trong bảng xếp hạng", () => {
  const withAvatar = (a: LeaderboardAttempt): LeaderboardAttempt => ({ ...a, avatarUrl: `/api/avatars/${a.studentId}.jpg` });
  const data = [withAvatar(sub("a", 9, 10)), withAvatar(sub("b", 8, 10)), withAvatar(sub("c", 7, 10))];

  it("bài của lớp (tên đầy đủ): hiện ảnh của mọi người", () => {
    const board = buildLeaderboard(data, "b", 10, "best");
    expect(board.top.map((e) => e.avatarUrl)).toEqual(["/api/avatars/a.jpg", "/api/avatars/b.jpg", "/api/avatars/c.jpg"]);
  });
  it("giáo viên xem (meId null) ở đề công khai: vẫn thấy ảnh", () => {
    expect(buildLeaderboard(data, null, 10, "first").top.every((e) => e.avatarUrl !== null)).toBe(true);
  });
  it("đề công khai, học sinh xem: tên người khác bị che thì ảnh cũng bị che, ảnh của mình giữ", () => {
    const board = buildLeaderboard(data, "b", 10, "first");
    expect(board.top.map((e) => [e.studentId, e.avatarUrl])).toEqual([
      ["a", null],
      ["b", "/api/avatars/b.jpg"],
      ["c", null],
    ]);
  });
  it("người chưa đặt ảnh: null", () => {
    expect(buildLeaderboard([sub("a", 9, 10)], "a", 10, "best").top[0].avatarUrl).toBeNull();
  });
});

describe("maskName", () => {
  it("giữ họ, rút gọn phần còn lại thành chữ cái đầu (người lạ không thấy tên đầy đủ)", () => {
    expect(maskName("Trần Trung Dũng")).toBe("Trần T. D.");
    expect(maskName("Lê An")).toBe("Lê A.");
    expect(maskName("  Nguyễn   Thị  Hoa ")).toBe("Nguyễn T. H.");
  });
  it("tên một chữ chỉ lộ chữ cái đầu; tên rỗng không lỗi", () => {
    expect(maskName("Dũng")).toBe("D.");
    expect(maskName("")).toBe("Ẩn danh");
  });
});

describe("buildLeaderboard", () => {
  it("đề công khai (chế độ first), người xem là học sinh: tên người khác rút gọn, tên mình giữ nguyên", () => {
    const rows = [sub("a", 9, 10, 0, "Trần Trung Dũng"), sub("b", 8, 10, 0, "Lê Thị Hoa")];
    const b = buildLeaderboard(rows, "a", undefined, "first");
    expect(b.top.find((e) => e.studentId === "b")?.name).toBe("Lê T. H.");
    expect(b.top.find((e) => e.studentId === "a")?.name).toBe("Trần Trung Dũng");
    expect(b.me?.name).toBe("Trần Trung Dũng");
  });
  it("giáo viên xem (meId null) thì thấy tên đầy đủ, và bài của lớp (chế độ best) không rút gọn", () => {
    const rows = [sub("a", 9, 10, 0, "Trần Trung Dũng"), sub("b", 8, 10, 0, "Lê Thị Hoa")];
    expect(buildLeaderboard(rows, null, undefined, "first").top.map((e) => e.name)).toEqual(["Trần Trung Dũng", "Lê Thị Hoa"]);
    expect(buildLeaderboard(rows, "a", undefined, "best").top.map((e) => e.name)).toEqual(["Trần Trung Dũng", "Lê Thị Hoa"]);
  });
  it("chế độ first: chỉ tính lần làm đầu tiên, bỏ qua lần làm lại điểm cao hơn (đề luyện tập)", () => {
    const b = buildLeaderboard(
      [sub("a", 5, 30, 0, "HS a", 1), sub("a", 10, 1, 60, "HS a", 2), sub("b", 7, 20, 0, "HS b", 1)],
      "a",
      undefined,
      "first",
    );
    expect(b.top.map((e) => [e.studentId, e.score])).toEqual([
      ["b", 7],
      ["a", 5],
    ]);
    expect(b.me?.rank).toBe(2);
  });

  it("chế độ first: lần đầu chưa nộp thì chưa có trong bảng (dù lần sau đã nộp)", () => {
    const first: LeaderboardAttempt = { ...sub("a", null, 0, 0, "HS a", 1), status: "IN_PROGRESS", submittedAt: null };
    const b = buildLeaderboard([first, sub("a", 9, 10, 60, "HS a", 2), sub("b", 4, 10)], "a", undefined, "first");
    expect(b.top.map((e) => e.studentId)).toEqual(["b"]);
    expect(b.me).toBeNull();
  });

  it("lấy lượt điểm cao nhất làm đại diện", () => {
    const b = buildLeaderboard([sub("a", 6, 10), sub("a", 8, 30)], null);
    expect(b.top).toHaveLength(1);
    expect(b.top[0].score).toBe(8);
    expect(b.top[0].durationSec).toBe(1800);
  });

  it("cùng điểm cao nhất thì lấy lượt làm nhanh nhất", () => {
    const b = buildLeaderboard([sub("a", 8, 20), sub("a", 8, 10, 60)], null);
    expect(b.top[0].durationSec).toBe(600);
  });

  it("xếp điểm giảm dần, hòa điểm thì làm nhanh hơn đứng trên, hòa nữa thì nộp sớm hơn", () => {
    const b = buildLeaderboard(
      [
        sub("slow", 9, 30), // 9 điểm, 30 phút
        sub("late", 9, 20, 100), // 9 điểm, 20 phút, nộp muộn
        sub("early", 9, 20, 0), // 9 điểm, 20 phút, nộp sớm
        sub("top", 10, 45),
      ],
      null,
    );
    expect(b.top.map((e) => [e.rank, e.studentId])).toEqual([
      [1, "top"],
      [2, "early"],
      [3, "late"],
      [4, "slow"],
    ]);
  });

  it("bỏ lượt chưa nộp và lượt không có điểm", () => {
    const inProgress: LeaderboardAttempt = { ...sub("x", null, 0), status: "IN_PROGRESS", submittedAt: null };
    const b = buildLeaderboard([inProgress, sub("y", null, 10), sub("z", 5, 10)], "x");
    expect(b.top.map((e) => e.studentId)).toEqual(["z"]);
    expect(b.total).toBe(1);
    expect(b.me).toBeNull();
  });

  it("top tối đa 10, me ở ngoài top", () => {
    const attempts = Array.from({ length: 14 }, (_, i) => sub(`s${i + 1}`, 10 - i * 0.5, 10));
    const b = buildLeaderboard(attempts, "s14");
    expect(b.top).toHaveLength(10);
    expect(b.total).toBe(14);
    expect(b.me?.rank).toBe(14);
    expect(b.me?.isMe).toBe(true);
    expect(b.top.some((e) => e.isMe)).toBe(false);
  });

  it("me nằm trong top thì isMe = true", () => {
    const attempts = Array.from({ length: 5 }, (_, i) => sub(`s${i + 1}`, 10 - i, 10));
    const b = buildLeaderboard(attempts, "s3");
    expect(b.me?.rank).toBe(3);
    expect(b.top[2].isMe).toBe(true);
  });

  it("chưa có lượt nộp hoặc meId null thì me = null", () => {
    expect(buildLeaderboard([sub("a", 5, 10)], "khac").me).toBeNull();
    expect(buildLeaderboard([sub("a", 5, 10)], null).me).toBeNull();
  });

  it("bài chỉ 1 người nộp", () => {
    const b = buildLeaderboard([sub("a", 7, 10)], "a");
    expect(b.top).toHaveLength(1);
    expect(b.me?.rank).toBe(1);
    expect(b.total).toBe(1);
  });

  it("bài chưa ai nộp", () => {
    expect(buildLeaderboard([], "a")).toEqual({ top: [], me: null, total: 0, mode: "best" });
  });

  it("không trả email", () => {
    const b = buildLeaderboard([sub("a", 7, 10)], "a");
    expect(Object.keys(b.top[0])).not.toContain("email");
    expect(Object.keys(b.me ?? {})).not.toContain("email");
  });

  it("hòa mọi tiêu chí thì xếp theo tên kiểu Việt Nam (theo tên gọi)", () => {
    const b = buildLeaderboard([sub("1", 8, 10, 0, "Nguyễn Văn Bình"), sub("2", 8, 10, 0, "Trần Thị An")], null);
    expect(b.top.map((e) => e.name)).toEqual(["Trần Thị An", "Nguyễn Văn Bình"]);
  });
});
