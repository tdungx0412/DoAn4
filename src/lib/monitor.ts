import { isAnswered } from "@/lib/answer-validate";

// Hàm thuần cho trang theo dõi của giáo viên: tiến độ làm bài, thời gian còn lại, lọc người chưa nộp.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "còn 12 phút", "còn 1 giờ 5 phút", "còn 3 ngày 2 giờ", hoặc "đã hết giờ". */
export function formatRemaining(deadline: Date, now: Date): string {
  const ms = deadline.getTime() - now.getTime();
  if (ms <= 0) return "đã hết giờ";
  if (ms < MIN) return "còn dưới 1 phút";
  if (ms < HOUR) return `còn ${Math.ceil(ms / MIN)} phút`;
  if (ms < DAY) {
    const hours = Math.floor(ms / HOUR);
    const minutes = Math.ceil((ms - hours * HOUR) / MIN);
    // 59 phút 30 giây làm tròn lên thành 60 phút: tính thành 1 giờ.
    if (minutes === 60) return `còn ${hours + 1} giờ`;
    return minutes === 0 ? `còn ${hours} giờ` : `còn ${hours} giờ ${minutes} phút`;
  }
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms - days * DAY) / HOUR);
  return hours === 0 ? `còn ${days} ngày` : `còn ${days} ngày ${hours} giờ`;
}

type QuestionType = "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";

/** Số câu đã trả lời của từng lượt (câu đã bỏ chọn hoặc để trống không tính; câu không còn thuộc đề bị bỏ qua). */
export function countAnswered(
  questions: readonly { id: string; type: QuestionType }[],
  answers: readonly { attemptId: string; questionId: string; selected: unknown; textAnswer: string | null }[],
): Map<string, number> {
  const typeById = new Map(questions.map((q) => [q.id, q.type]));
  const counts = new Map<string, number>();
  for (const a of answers) {
    const type = typeById.get(a.questionId);
    if (!type || !isAnswered(type, a.selected, a.textAnswer)) continue;
    counts.set(a.attemptId, (counts.get(a.attemptId) ?? 0) + 1);
  }
  return counts;
}

export type ShowMode = "all" | "pending";

export function parseShow(value: string | undefined): ShowMode {
  return value === "pending" ? "pending" : "all";
}

/** "pending" = chưa nộp: gồm cả người chưa làm lẫn người đang làm dở. */
export function filterPending<T extends { state: "SUBMITTED" | "IN_PROGRESS" | "NOT_STARTED" }>(rows: readonly T[], mode: ShowMode): T[] {
  return mode === "pending" ? rows.filter((r) => r.state !== "SUBMITTED") : [...rows];
}
