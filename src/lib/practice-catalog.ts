// Hàm thuần dựng kho đề luyện tập cho học sinh (không truy cập CSDL, để test được).
import { isExpired } from "@/lib/attempt-rules";

export type PracticeExamRow = {
  assignmentId: string;
  subjectId: string;
  topic: string | null;
  title: string;
  questionCount: number;
  durationMin: number;
  maxAttempts: number;
  /** Đề đang mở. Đề tạm đóng chỉ hiện cho học sinh đã từng làm hoặc luyện (để thấy lại kết quả cũ), không cho làm tiếp. */
  isActive: boolean;
};
export type StudentAttemptRow = { assignmentId: string; status: "IN_PROGRESS" | "SUBMITTED" | "VOIDED"; score: number | null; deadlineAt: Date };
export type PracticeExamCard = PracticeExamRow & {
  attemptsUsed: number;
  /** Điểm cao nhất trong các lượt đã nộp (điểm đại diện, như bảng điểm), chưa nộp lượt nào thì null. */
  bestScore: number | null;
  inProgress: boolean;
  attemptsLeft: number;
  /** Đề đang mở và đã nộp ít nhất một lần: mở chế độ "Luyện từng câu". */
  canLearn: boolean;
  /** Tiến độ luyện từng câu; null khi chưa luyện câu nào. */
  learn: { answered: number; correct: number } | null;
};
export type PracticeTopicGroup = { topic: string; exams: PracticeExamCard[] };

const OTHER_TOPIC = "Khác";

/**
 * Tiến độ luyện từng câu theo từng đề. Chỉ đếm câu CÒN nằm trong đề: dòng luyện của câu đã bị gỡ khỏi đề (mồ côi)
 * bị bỏ qua, nếu không "Đã luyện X/40 · đúng Y%" có thể sai hoặc vượt quá số câu.
 */
export function countLearnProgress(
  answers: readonly { assignmentId: string; questionId: string; isCorrect: boolean }[],
  questionIdsByAssignment: ReadonlyMap<string, ReadonlySet<string>>,
): Map<string, { answered: number; correct: number }> {
  const counts = new Map<string, { answered: number; correct: number }>();
  for (const a of answers) {
    if (!questionIdsByAssignment.get(a.assignmentId)?.has(a.questionId)) continue;
    const cur = counts.get(a.assignmentId) ?? { answered: 0, correct: 0 };
    cur.answered++;
    if (a.isCorrect) cur.correct++;
    counts.set(a.assignmentId, cur);
  }
  return counts;
}

/** Môn được chọn: id hợp lệ thì dùng, id lạ hoặc thiếu thì lấy môn đầu, không có môn nào thì null. */
export function pickSubject(subjectIds: readonly string[], requested: string | undefined): string | null {
  if (requested && subjectIds.includes(requested)) return requested;
  return subjectIds[0] ?? null;
}

/** Lọc đề của môn đã chọn, gắn số lượt/điểm cao nhất của học sinh, rồi nhóm theo chủ đề (giữ thứ tự xuất hiện). */
export function buildPracticeCatalog(
  exams: readonly PracticeExamRow[],
  attempts: readonly StudentAttemptRow[],
  subjectId: string,
  now: Date,
  learnCounts: ReadonlyMap<string, { answered: number; correct: number }> = new Map(),
): PracticeTopicGroup[] {
  const groups = new Map<string, PracticeExamCard[]>();
  for (const e of exams) {
    if (e.subjectId !== subjectId) continue;
    const mine = attempts.filter((a) => a.assignmentId === e.assignmentId);
    let bestScore: number | null = null;
    for (const a of mine) {
      if (a.status === "SUBMITTED" && a.score !== null && (bestScore === null || a.score > bestScore)) bestScore = a.score;
    }
    const card: PracticeExamCard = {
      ...e,
      attemptsUsed: mine.length,
      bestScore,
      // Không có tác vụ nền: lượt bỏ dở quá hạn vẫn là IN_PROGRESS tới khi được chốt "lười".
      // Chỉ coi là đang làm khi còn hạn (cùng quy tắc isExpired với startAttempt), nếu không nút "Làm tiếp" sẽ sai.
      inProgress: mine.some((a) => a.status === "IN_PROGRESS" && !isExpired(a.deadlineAt, now)),
      attemptsLeft: Math.max(0, e.maxAttempts - mine.length),
      canLearn: e.isActive && mine.some((a) => a.status === "SUBMITTED"),
      learn: learnCounts.get(e.assignmentId) ?? null,
    };
    const key = e.topic?.trim() || OTHER_TOPIC;
    const list = groups.get(key);
    if (list) list.push(card);
    else groups.set(key, [card]);
  }
  return [...groups].map(([topic, list]) => ({ topic, exams: list }));
}

/** Thứ tự môn trên trang kho đề (như đề thi THPT, giống prisma/seed.ts); môn ngoài danh sách xếp sau theo tên. */
const SUBJECT_ORDER = [
  "Toán",
  "Vật lí",
  "Hóa học",
  "Sinh học",
  "Tiếng Anh",
  "Lịch sử",
  "Địa lí",
  "Giáo dục kinh tế và pháp luật",
  "Tin học",
];

export function compareSubjectNames(a: string, b: string): number {
  const ia = SUBJECT_ORDER.indexOf(a);
  const ib = SUBJECT_ORDER.indexOf(b);
  if (ia !== ib) return (ia === -1 ? Infinity : ia) - (ib === -1 ? Infinity : ib);
  return a.localeCompare(b, "vi");
}
