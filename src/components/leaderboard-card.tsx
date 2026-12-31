import { Avatar } from "@/components/avatar";
import { card } from "@/components/ui";
import { formatPoints } from "@/lib/format";
import type { Leaderboard } from "@/lib/leaderboard";

const minutes = (sec: number) => Math.max(1, Math.ceil(sec / 60));

/** Bảng xếp hạng (top 10 + hạng của mình). Dùng chung cho trang kết quả của học sinh và của giáo viên. */
export function LeaderboardCard({ board, title, note }: { board: Leaderboard; title: string; note?: string }) {
  if (board.total === 0) return null;

  return (
    <section aria-label={title} className={card}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="text-sm text-slate-600">{board.total} bạn đã nộp</span>
      </div>
      {note && <p className="mb-3 text-sm text-slate-600">{note}</p>}
      {board.mode === "first" && (
        <p className="mb-3 text-sm text-slate-600">Đề luyện tập: xếp hạng theo lần làm đầu tiên của mỗi bạn (các lần làm lại không tính).</p>
      )}

      <ol className="divide-y divide-slate-100">
        {board.top.map((e) => (
          <li
            key={e.studentId}
            aria-current={e.isMe ? "true" : undefined}
            className={`flex items-center gap-3 px-2 py-2 ${e.isMe ? "rounded-lg bg-blue-50 font-semibold" : ""}`}
          >
            <span className="w-7 shrink-0 text-right font-bold text-slate-500">{e.rank}</span>
            <Avatar name={e.name} avatarUrl={e.avatarUrl} size="sm" />
            <span className="min-w-0 flex-1 break-words">
              {e.name}
              {e.isMe && <span className="ml-1 whitespace-nowrap text-sm font-medium text-blue-800">(bạn)</span>}
            </span>
            <span className="shrink-0 font-semibold text-primary">{formatPoints(e.score)}</span>
            <span className="w-16 shrink-0 text-right text-sm text-slate-500">{minutes(e.durationSec)} phút</span>
          </li>
        ))}
      </ol>

      {board.me && (
        <p className="mt-3 border-t border-slate-200 pt-3 text-sm">
          Bạn hạng <strong>{board.me.rank}</strong>/{board.total} · {formatPoints(board.me.score)} điểm
        </p>
      )}
    </section>
  );
}
