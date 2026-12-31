import { normalizeShortAnswer } from "@/lib/short-answer";
import { isAnswered } from "@/lib/answer-validate";

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- Điểm ----------

/** Điểm cao nhất của từng học sinh (điểm đại diện). Bỏ qua lượt chưa có điểm. */
export function bestScorePerStudent(attempts: readonly { studentId: string; score: number | null }[]): Map<string, number> {
  const best = new Map<string, number>();
  for (const a of attempts) {
    if (a.score === null) continue;
    const cur = best.get(a.studentId);
    if (cur === undefined || a.score > cur) best.set(a.studentId, a.score);
  }
  return best;
}

export type ScoreSummary = { count: number; average: number | null; max: number | null; min: number | null };

export function summarizeScores(scores: readonly number[]): ScoreSummary {
  if (scores.length === 0) return { count: 0, average: null, max: null, min: null };
  const sum = scores.reduce((s, x) => s + x, 0);
  return {
    count: scores.length,
    average: round2(sum / scores.length),
    max: round2(Math.max(...scores)),
    min: round2(Math.min(...scores)),
  };
}

export type HistogramBin = { label: string; from: number; to: number; count: number };

/** 5 khoảng điểm: [0,2) [2,4) [4,6) [6,8) [8,10] (10 điểm thuộc khoảng cuối). */
export function scoreHistogram(scores: readonly number[]): HistogramBin[] {
  const bins: HistogramBin[] = [
    { label: "0 – dưới 2", from: 0, to: 2, count: 0 },
    { label: "2 – dưới 4", from: 2, to: 4, count: 0 },
    { label: "4 – dưới 6", from: 4, to: 6, count: 0 },
    { label: "6 – dưới 8", from: 6, to: 8, count: 0 },
    { label: "8 – 10", from: 8, to: 10, count: 0 },
  ];
  for (const s of scores) {
    const clamped = Math.min(10, Math.max(0, s));
    const index = Math.min(4, Math.floor(clamped / 2));
    bins[index].count++;
  }
  return bins;
}


const viCollator = new Intl.Collator("vi");

function nameKey(name: string) {
  const words = name.trim().split(/\s+/);
  return { given: words[words.length - 1] ?? "", rest: words.slice(0, -1).join(" ") };
}

/**
 * So sánh tên theo cách danh sách lớp ở Việt Nam: xếp theo TÊN (từ cuối), rồi họ và tên đệm.
 * "Nguyễn An" đứng trước "Trần Bình".
 */
export function compareVietnameseNames(a: { name: string; email: string }, b: { name: string; email: string }): number {
  const x = nameKey(a.name);
  const y = nameKey(b.name);
  return viCollator.compare(x.given, y.given) || viCollator.compare(x.rest, y.rest) || viCollator.compare(a.email, b.email);
}

// ---------- Bảng điểm ----------

export type GradebookStudent = { id: string; name: string; email: string; avatarUrl?: string | null };

export type GradebookAttempt = {
  id: string;
  studentId: string;
  attemptNo: number;
  status: "IN_PROGRESS" | "SUBMITTED" | "VOIDED";
  score: number | null;
  startedAt: Date;
  submittedAt: Date | null;
  deadlineAt: Date;
  tabLeaveCount: number;
  /** Lý do giáo viên hủy lượt (chỉ có khi status = VOIDED). */
  voidReason?: string | null;
};

export type GradebookState = "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED";

export type GradebookRow = {
  student: GradebookStudent;
  attempts: (GradebookAttempt & { minutes: number | null })[];
  best: number | null;
  state: GradebookState;
};

/**
 * Ghép học sinh với các lượt làm. `students` gồm thành viên lớp (nếu bài giao cho lớp) để hiện cả người chưa làm;
 * ai có lượt làm mà không nằm trong danh sách (bài mở cho mọi người có mã) thì thêm từ `extraStudents`.
 */
export function buildGradebook(
  students: readonly GradebookStudent[],
  extraStudents: readonly GradebookStudent[],
  attempts: readonly GradebookAttempt[],
  sort: "name" | "score" = "name",
  now: Date = new Date(),
): GradebookRow[] {
  const byId = new Map<string, GradebookStudent>();
  for (const s of [...students, ...extraStudents]) if (!byId.has(s.id)) byId.set(s.id, s);

  const best = bestScorePerStudent(attempts.filter((a) => a.status !== "VOIDED"));

  const rows: GradebookRow[] = [...byId.values()].map((student) => {
    const mine = attempts
      .filter((a) => a.studentId === student.id)
      .sort((a, b) => a.attemptNo - b.attemptNo)
      .map((a) => ({
        ...a,
        minutes: a.submittedAt ? Math.max(1, Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 60_000)) : null,
      }));

    const live = mine.some((a) => a.status === "IN_PROGRESS" && now < a.deadlineAt);
    const done = mine.some((a) => a.status === "SUBMITTED");
    const state: GradebookState = live ? "IN_PROGRESS" : done ? "SUBMITTED" : mine.some((a) => a.status === "IN_PROGRESS") ? "IN_PROGRESS" : "NOT_STARTED";
    return { student, attempts: mine, best: best.get(student.id) ?? null, state };
  });

  const byName = (a: GradebookRow, b: GradebookRow) => compareVietnameseNames(a.student, b.student);

  rows.sort((a, b) => {
    if (sort === "score") {
      // Có điểm xếp trước (cao xuống thấp), rồi người đang làm, cuối cùng là người chưa làm.
      if (a.best !== null && b.best !== null && a.best !== b.best) return b.best - a.best;
      if ((a.best === null) !== (b.best === null)) return a.best === null ? 1 : -1;
    }
    return byName(a, b);
  });
  return rows;
}

// ---------- Thống kê từng câu ----------

export type StatQuestion = {
  questionId: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  options: { id: string; label: string; content: string; isCorrect: boolean }[];
  correctText: string | null;
};

export type StatAnswer = {
  questionId: string;
  selected: unknown;
  textAnswer: string | null;
  score: number | null;
  isCorrect: boolean | null;
};

export type QuestionStat = {
  questionId: string;
  totalAttempts: number;
  correct: number;
  partial: number;
  wrong: number;
  unanswered: number;
  /** Tỉ lệ đúng hoàn toàn trên tổng số lượt đã nộp (0..1). */
  correctRate: number;
  /** Chọn 1: số lượt chọn từng đáp án (nhãn gốc A-D). */
  optionCounts: { label: string; content: string; isCorrect: boolean; count: number }[];
  /** Đúng/Sai: tỉ lệ lượt trả lời đúng từng ý. */
  statementRates: { label: string; content: string; rightRate: number }[];
  /** Trả lời ngắn: các đáp án sai hay gặp nhất. */
  commonWrong: { text: string; count: number }[];
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Thống kê từng câu trên MỌI lượt đã nộp. Mỗi lượt đã nộp được tính một lần cho mỗi câu (không có bản ghi = chưa làm). */
export function computeQuestionStats(
  questions: readonly StatQuestion[],
  answers: readonly StatAnswer[],
  totalAttempts: number,
): QuestionStat[] {
  const byQuestion = new Map<string, StatAnswer[]>();
  for (const a of answers) {
    const list = byQuestion.get(a.questionId);
    if (list) list.push(a);
    else byQuestion.set(a.questionId, [a]);
  }

  return questions.map((q) => {
    const rows = byQuestion.get(q.questionId) ?? [];
    let correct = 0, partial = 0, wrong = 0;
    const optionCount = new Map<string, number>();
    const stmtRight = new Map<string, number>();
    const wrongText = new Map<string, number>();

    for (const a of rows) {
      const answered = isAnswered(q.type, a.selected, a.textAnswer);
      if (a.isCorrect) correct++;
      else if ((a.score ?? 0) > 0) partial++;
      else if (answered) wrong++;

      if (q.type === "SINGLE_CHOICE" && typeof a.selected === "string") {
        optionCount.set(a.selected, (optionCount.get(a.selected) ?? 0) + 1);
      }
      if (q.type === "TRUE_FALSE") {
        const map = isPlainObject(a.selected) ? a.selected : {};
        for (const o of q.options) if (map[o.id] === o.isCorrect) stmtRight.set(o.id, (stmtRight.get(o.id) ?? 0) + 1);
      }
      if (q.type === "SHORT_ANSWER" && answered && !a.isCorrect) {
        const key = normalizeShortAnswer(a.textAnswer ?? "");
        wrongText.set(key, (wrongText.get(key) ?? 0) + 1);
      }
    }

    // Lượt đã nộp nhưng không có bản ghi cho câu này vẫn tính là chưa làm, nên tổng 4 loại luôn bằng totalAttempts.
    const unanswered = Math.max(0, totalAttempts - correct - partial - wrong);

    return {
      questionId: q.questionId,
      totalAttempts,
      correct,
      partial,
      wrong,
      unanswered,
      correctRate: totalAttempts > 0 ? round2(correct / totalAttempts) : 0,
      optionCounts:
        q.type === "SINGLE_CHOICE"
          ? q.options.map((o) => ({ label: o.label, content: o.content, isCorrect: o.isCorrect, count: optionCount.get(o.id) ?? 0 }))
          : [],
      statementRates:
        q.type === "TRUE_FALSE"
          ? q.options.map((o) => ({
              label: o.label,
              content: o.content,
              rightRate: totalAttempts > 0 ? round2((stmtRight.get(o.id) ?? 0) / totalAttempts) : 0,
            }))
          : [],
      commonWrong: [...wrongText.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([text, count]) => ({ text, count })),
    };
  });
}

// ---------- Bảng điểm cả lớp ----------

export type ClassAssignmentColumn = { id: string; title: string };

export type ClassGradebookRow = {
  student: GradebookStudent;
  /** Điểm cao nhất của học sinh ở từng bài giao (theo thứ tự cột); null = chưa làm. */
  cells: (number | null)[];
  /** Trung bình các bài ĐÃ làm (bài chưa làm không tính là 0). */
  average: number | null;
  doneCount: number;
};

export type ClassGradebook = {
  rows: ClassGradebookRow[];
  /** Điểm trung bình của từng bài giao trên những học sinh đã làm. */
  columnAverages: (number | null)[];
};

export function buildClassGradebook(
  students: readonly GradebookStudent[],
  assignments: readonly ClassAssignmentColumn[],
  attempts: readonly { assignmentId: string; studentId: string; score: number | null; status: "IN_PROGRESS" | "SUBMITTED" | "VOIDED" }[],
): ClassGradebook {
  // điểm cao nhất theo từng cặp (bài giao, học sinh), chỉ tính lượt đã nộp
  const best = new Map<string, number>();
  for (const a of attempts) {
    if (a.status !== "SUBMITTED" || a.score === null) continue;
    const key = `${a.assignmentId}|${a.studentId}`;
    const cur = best.get(key);
    if (cur === undefined || a.score > cur) best.set(key, a.score);
  }

  const rows: ClassGradebookRow[] = [...students]
    .sort(compareVietnameseNames)
    .map((student) => {
      const cells = assignments.map((as) => best.get(`${as.id}|${student.id}`) ?? null);
      const done = cells.filter((c): c is number => c !== null);
      return {
        student,
        cells,
        average: done.length > 0 ? round2(done.reduce((s, x) => s + x, 0) / done.length) : null,
        doneCount: done.length,
      };
    });

  const columnAverages = assignments.map((_, i) => {
    const values = rows.map((r) => r.cells[i]).filter((c): c is number => c !== null);
    return values.length > 0 ? round2(values.reduce((s, x) => s + x, 0) / values.length) : null;
  });

  return { rows, columnAverages };
}
