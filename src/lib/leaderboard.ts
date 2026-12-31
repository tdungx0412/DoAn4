// Bảng xếp hạng của một bài giao (hàm thuần, không truy cập CSDL, để test được).
import { compareVietnameseNames } from "@/lib/stats";

export type LeaderboardAttempt = {
  /** Lần làm thứ mấy của học sinh trong bài giao (1, 2, ...). */
  attemptNo: number;
  studentId: string;
  name: string;
  /** Chỉ dùng để xếp tên ổn định khi hòa mọi tiêu chí; không bao giờ đưa ra kết quả. */
  email: string;
  /** Ảnh đại diện; bảng xếp hạng che tên (đề công khai) thì cũng không hiện ảnh của người khác. */
  avatarUrl?: string | null;
  score: number | null;
  status: "IN_PROGRESS" | "SUBMITTED" | "VOIDED";
  startedAt: Date;
  submittedAt: Date | null;
};

export type LeaderboardEntry = { rank: number; studentId: string; name: string; avatarUrl: string | null; score: number; durationSec: number; isMe: boolean };
export type Leaderboard = { top: LeaderboardEntry[]; me: LeaderboardEntry | null; total: number; mode: LeaderboardMode };

/**
 * Cách chọn lượt đại diện:
 *  - "best": lượt điểm cao nhất (bài giao của giáo viên, giống bảng điểm).
 *  - "first": chỉ lần làm đầu tiên. Dùng cho đề luyện tập: đề này hiện đáp án ngay sau mỗi lần nộp và cho làm nhiều lần,
 *    nếu tính lượt tốt nhất thì học sinh xem đáp án rồi làm lại thật nhanh là luôn đứng đầu.
 */
export type LeaderboardMode = "best" | "first";

/**
 * Rút gọn tên để hiện cho người lạ: giữ họ, các chữ sau chỉ lấy chữ cái đầu ("Trần Trung Dũng" -> "Trần T. D.").
 * Dùng cho đề luyện tập công khai, nơi học sinh không quen nhau và không nên thấy tên thật đầy đủ của nhau.
 */
export function maskName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Ẩn danh";
  const initial = (w: string) => `${Array.from(w)[0].toLocaleUpperCase("vi")}.`;
  if (words.length === 1) return initial(words[0]);
  return [words[0], ...words.slice(1).map(initial)].join(" ");
}

/** Học sinh thấy tối đa 10 người đầu (không phơi điểm của các bạn điểm thấp). */
export const LEADERBOARD_SIZE = 10;

type Best = { studentId: string; name: string; email: string; avatarUrl: string | null; score: number; durationMs: number; submittedMs: number };

/** Lượt a "tốt hơn" lượt b: điểm cao hơn → làm nhanh hơn → nộp sớm hơn. Số âm nghĩa là a đứng trước. */
function compareBest(a: Best, b: Best): number {
  return b.score - a.score || a.durationMs - b.durationMs || a.submittedMs - b.submittedMs;
}

/**
 * Xếp hạng học sinh theo lượt đại diện: điểm cao nhất; hòa thì lượt làm nhanh nhất, rồi nộp sớm nhất.
 * Chỉ tính lượt đã nộp và có điểm. Thứ tự: điểm giảm dần → thời gian làm → giờ nộp → tên (kiểu Việt Nam).
 */
export function buildLeaderboard(
  attempts: readonly LeaderboardAttempt[],
  meId: string | null,
  size: number = LEADERBOARD_SIZE,
  mode: LeaderboardMode = "best",
): Leaderboard {
  const best = new Map<string, Best>();
  for (const a of attempts) {
    if (mode === "first" && a.attemptNo !== 1) continue;
    if (a.status !== "SUBMITTED" || a.score === null || a.submittedAt === null) continue;
    const cand: Best = {
      studentId: a.studentId,
      name: a.name,
      email: a.email,
      avatarUrl: a.avatarUrl ?? null,
      score: a.score,
      durationMs: Math.max(0, a.submittedAt.getTime() - a.startedAt.getTime()),
      submittedMs: a.submittedAt.getTime(),
    };
    const cur = best.get(a.studentId);
    if (!cur || compareBest(cand, cur) < 0) best.set(a.studentId, cand);
  }

  // Đề công khai (chế độ "first") mà người xem là học sinh (meId có giá trị): tên người khác rút gọn.
  // Giáo viên xem (meId = null) và bài của lớp (chế độ "best", học sinh cùng lớp quen nhau) giữ tên đầy đủ.
  const mask = mode === "first" && meId !== null;
  const ranked = [...best.values()]
    .sort((a, b) => compareBest(a, b) || compareVietnameseNames(a, b))
    .map<LeaderboardEntry>((b, i) => ({
      rank: i + 1,
      studentId: b.studentId,
      name: mask && b.studentId !== meId ? maskName(b.name) : b.name,
      // Tên bị che thì ảnh cũng không hiện: ảnh thật sẽ làm lộ danh tính người mà tên đã che.
      avatarUrl: mask && b.studentId !== meId ? null : b.avatarUrl,
      score: b.score,
      durationSec: Math.round(b.durationMs / 1000),
      isMe: b.studentId === meId,
    }));

  return { top: ranked.slice(0, size), me: ranked.find((e) => e.isMe) ?? null, total: ranked.length, mode };
}
