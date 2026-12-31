import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { parseAnswerInput } from "@/lib/answer-validate";
import { buildQuestionViews, type AttemptView } from "@/lib/attempt-view";
import {
  computeDeadline,
  decideStart,
  denyMessage,
  canKeepWorking,
  classifyAttempts,
  isExpired,
  type DenyReason,
} from "@/lib/attempt-rules";
import { gradeAttempt, type GradingAnswer, type GradingQuestion } from "@/lib/grading";
import { isValidCodeFormat, normalizeCode } from "@/lib/class-code";
import { assignmentStatus, type AssignmentStatus } from "@/lib/assignment-status";
import { seededShuffle } from "@/lib/shuffle";
import { applyGrant } from "@/lib/attempt-grant";

// Mọi hàm ở đây nhận studentId đã được xác thực ở lớp Server Action và luôn gắn studentId vào truy vấn,
// nên học sinh chỉ chạm được vào lượt làm của chính mình.

/**
 * Lúc hết giờ cả lớp nộp cùng lúc: giao dịch phải xếp hàng chờ kết nối CSDL. Mặc định của Prisma chỉ chờ 2 giây
 * rồi báo lỗi P2028 (kiểm thử tải 100 học sinh: 60/100 bài nộp hỏng). Cho chờ lâu hơn để xếp hàng thay vì hỏng.
 */
const TX_OPTIONS = { maxWait: 15_000, timeout: 20_000 } as const;

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

// ---------- Chấm và chốt bài ----------

/**
 * Nộp và chấm một lượt làm. An toàn khi gọi nhiều lần, từ nhiều nơi cùng lúc:
 * khóa dòng lượt làm (FOR UPDATE) nên chỉ MỘT tiến trình chấm, các tiến trình khác thấy bài đã nộp và bỏ qua.
 * Nếu gọi sau hạn thì giờ nộp được ghi là đúng hạn (không tính phần quá hạn).
 */
export async function finalizeAttempt(attemptId: string, now: Date = new Date()): Promise<void> {
  await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM Attempt WHERE id = ${attemptId} FOR UPDATE`;
    if (locked.length === 0 || locked[0].status !== "IN_PROGRESS") return;

    const attempt = await tx.attempt.findUniqueOrThrow({
      where: { id: attemptId },
      select: { deadlineAt: true, assignment: { select: { examId: true } } },
    });

    const [examQuestions, answers] = await Promise.all([
      tx.examQuestion.findMany({
        where: { examId: attempt.assignment.examId },
        select: {
          points: true,
          question: { select: { id: true, type: true, correctText: true, options: { select: { id: true, isCorrect: true } } } },
        },
      }),
      tx.answer.findMany({ where: { attemptId }, select: { questionId: true, selected: true, textAnswer: true } }),
    ]);

    const questions: GradingQuestion[] = examQuestions.map((eq) => ({
      id: eq.question.id,
      type: eq.question.type,
      points: eq.points,
      correctText: eq.question.correctText,
      options: eq.question.options,
    }));
    const answerMap: Record<string, GradingAnswer> = {};
    for (const a of answers) answerMap[a.questionId] = { selected: a.selected, textAnswer: a.textAnswer };

    const graded = gradeAttempt(questions, answerMap);

    // Mỗi câu có đúng một bản ghi Answer (câu bỏ trống cũng có, để thống kê sau này).
    // Ghi GỘP thay vì từng câu một: câu chưa có bản ghi thì tạo một lần (createMany), câu đã có thì gom theo
    // cặp (điểm, đúng/sai) và cập nhật mỗi nhóm bằng một lệnh. Đề 40 câu từ ~40 lệnh còn ~3-6 lệnh,
    // nên dòng Attempt bị khóa ngắn hơn và nhiều bài nộp cùng lúc (lúc hết giờ) không phải xếp hàng lâu.
    const existing = new Set(answers.map((a) => a.questionId));
    const missing = graded.items.filter((i) => !existing.has(i.questionId));
    if (missing.length > 0) {
      await tx.answer.createMany({
        data: missing.map((i) => ({ attemptId, questionId: i.questionId, score: i.score, isCorrect: i.isCorrect })),
      });
    }
    const groups = new Map<string, { score: number; isCorrect: boolean; ids: string[] }>();
    for (const item of graded.items) {
      if (!existing.has(item.questionId)) continue;
      const key = `${item.score}|${item.isCorrect}`;
      const g = groups.get(key);
      if (g) g.ids.push(item.questionId);
      else groups.set(key, { score: item.score, isCorrect: item.isCorrect, ids: [item.questionId] });
    }
    for (const g of groups.values()) {
      await tx.answer.updateMany({
        where: { attemptId, questionId: { in: g.ids } },
        data: { score: g.score, isCorrect: g.isCorrect },
      });
    }

    await tx.attempt.update({
      where: { id: attemptId },
      data: {
        status: "SUBMITTED",
        submittedAt: now > attempt.deadlineAt ? attempt.deadlineAt : now,
        score: graded.score10,
      },
    });
  }, TX_OPTIONS);
}

// ---------- Bắt đầu ----------

export type StartResult =
  | { ok: true; attemptId: string; resumed: boolean }
  | { ok: false; reason: DenyReason | "NOT_FOUND" | "EMPTY_EXAM"; message: string };

export async function startAttempt(studentId: string, assignmentId: string, now: Date = new Date()): Promise<StartResult> {
  const base = await db.assignment.findUnique({
    where: { id: assignmentId },
    select: {
      id: true,
      isActive: true,
      openAt: true,
      closeAt: true,
      classId: true,
      maxAttempts: true,
      durationMin: true,
      shuffleQuestions: true,
      exam: { select: { questions: { orderBy: { position: "asc" }, select: { questionId: true } } } },
      // Giáo viên có thể cấp thêm lượt / giờ đóng riêng cho đúng học sinh này.
      attemptGrants: { where: { studentId }, select: { extraAttempts: true, closeAt: true } },
    },
  });
  if (!base) return { ok: false, reason: "NOT_FOUND", message: "Không tìm thấy bài." };
  const { attemptGrants, ...rest } = base;
  const assignment = applyGrant(rest, attemptGrants[0]);
  if (assignment.exam.questions.length === 0) {
    return { ok: false, reason: "EMPTY_EXAM", message: "Đề này chưa có câu hỏi." };
  }

  // Lượt nào đang làm dở mà đã quá hạn thì chốt luôn (không cần tác vụ chạy nền).
  const list = () =>
    db.attempt.findMany({ where: { assignmentId, studentId }, select: { id: true, status: true, deadlineAt: true } });
  let existing = await list();
  // Quá hạn hẳn (qua cả dung sai GRACE_MS) thì chốt; còn trong dung sai thì chưa chốt (đáp án giây cuối còn lưu được)
  // nhưng cũng chưa cho mở lượt mới chồng lên (xem bên dưới).
  const first = classifyAttempts(existing, now);
  for (const a of first.toFinalize) await finalizeAttempt(a.id, now);
  if (first.toFinalize.length > 0) existing = await list();

  const membership = assignment.classId
    ? ((
        await db.classMember.findUnique({
          where: { classId_studentId: { classId: assignment.classId, studentId } },
          select: { status: true },
        })
      )?.status ?? null)
    : null;

  const { resumable, settling } = classifyAttempts(existing, now);
  if (!resumable && settling.length > 0) return { ok: false, reason: "PREVIOUS_ENDING", message: denyMessage("PREVIOUS_ENDING") };
  const decision = decideStart({
    assignment,
    membership,
    attemptsUsed: existing.length,
    hasResumable: Boolean(resumable),
    now,
  });

  if (decision.kind === "deny") {
    return { ok: false, reason: decision.reason, message: denyMessage(decision.reason, decision.status) };
  }
  if (decision.kind === "resume" && resumable) return { ok: true, attemptId: resumable.id, resumed: true };

  const attemptNo = decision.kind === "start" ? decision.attemptNo : existing.length + 1;
  const ids = assignment.exam.questions.map((q) => q.questionId);
  const order = assignment.shuffleQuestions ? seededShuffle(ids, `order:${studentId}:${assignmentId}:${attemptNo}`) : ids;

  try {
    const created = await db.attempt.create({
      data: {
        assignmentId,
        studentId,
        attemptNo,
        startedAt: now,
        deadlineAt: computeDeadline(now, assignment.durationMin, assignment.closeAt),
        questionOrder: order,
      },
      select: { id: true },
    });
    return { ok: true, attemptId: created.id, resumed: false };
  } catch (error) {
    // Giáo viên xóa bài giao (chưa có lượt làm) đúng lúc học sinh bấm Bắt đầu: khóa ngoại chặn, báo "không tìm thấy bài".
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
      return { ok: false, reason: "NOT_FOUND", message: "Không tìm thấy bài." };
    }
    if (!isUniqueViolation(error)) throw error;
    // Hai tab bấm Bắt đầu cùng lúc: ràng buộc duy nhất (assignmentId, studentId, attemptNo) chặn lượt thứ hai.
    const again = await list();
    const live = again.find((a) => a.status === "IN_PROGRESS" && now < a.deadlineAt);
    if (live) return { ok: true, attemptId: live.id, resumed: true };
    return { ok: false, reason: "NO_ATTEMPTS_LEFT", message: denyMessage("NO_ATTEMPTS_LEFT") };
  }
}

// ---------- Lưu đáp án ----------

export type SaveResult =
  | { ok: true }
  | { ok: false; reason: "NOT_FOUND" | "SUBMITTED" | "EXPIRED" | "INVALID" };

export async function saveAnswer(
  studentId: string,
  attemptId: string,
  questionId: string,
  payload: unknown,
  now: Date = new Date(),
): Promise<SaveResult> {
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, studentId },
    select: {
      status: true,
      deadlineAt: true,
      // Tư cách thành viên đọc cùng một truy vấn (không thêm lượt đi về CSDL ở đường lưu đáp án rất nóng này).
      assignment: { select: { examId: true, classId: true, class: { select: { members: { where: { studentId }, select: { status: true } } } } } },
    },
  });
  if (!attempt) return { ok: false, reason: "NOT_FOUND" };
  if (attempt.status !== "IN_PROGRESS") return { ok: false, reason: "SUBMITTED" };
  if (isExpired(attempt.deadlineAt, now)) {
    await finalizeAttempt(attemptId, now);
    return { ok: false, reason: "EXPIRED" };
  }
  // Giáo viên xóa học sinh khỏi lớp giữa lúc đang làm: chốt phần đã lưu và báo "đã nộp" để trình duyệt chuyển sang trang kết quả.
  if (!canKeepWorking(attempt.assignment.classId, attempt.assignment.class?.members[0]?.status ?? null)) {
    await finalizeAttempt(attemptId, now);
    return { ok: false, reason: "SUBMITTED" };
  }

  // Câu phải thuộc đề của bài này; id đáp án phải thuộc đúng câu đó.
  const examQuestion = await db.examQuestion.findUnique({
    where: { examId_questionId: { examId: attempt.assignment.examId, questionId } },
    select: { question: { select: { type: true, options: { select: { id: true } } } } },
  });
  if (!examQuestion) return { ok: false, reason: "INVALID" };

  const parsed = parseAnswerInput(examQuestion.question, payload);
  if (!parsed.ok) return { ok: false, reason: "INVALID" };

  return db.$transaction(async (tx): Promise<SaveResult> => {
    // Khóa dòng lượt làm để việc lưu không thể chen vào giữa lúc đang nộp và chấm bài.
    const locked = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM Attempt WHERE id = ${attemptId} FOR UPDATE`;
    if (locked.length === 0 || locked[0].status !== "IN_PROGRESS") return { ok: false, reason: "SUBMITTED" };

    const selected = parsed.selected === null ? Prisma.DbNull : parsed.selected;
    await tx.answer.upsert({
      where: { attemptId_questionId: { attemptId, questionId } },
      create: { attemptId, questionId, selected, textAnswer: parsed.textAnswer },
      update: { selected, textAnswer: parsed.textAnswer },
    });
    return { ok: true };
  }, TX_OPTIONS);
}

// ---------- Nộp ----------

export async function submitAttempt(studentId: string, attemptId: string, now: Date = new Date()): Promise<{ ok: boolean }> {
  const attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: { id: true } });
  if (!attempt) return { ok: false };
  await finalizeAttempt(attemptId, now);
  return { ok: true };
}

// ---------- Đọc dữ liệu cho giao diện học sinh ----------

export type LoadAttemptResult =
  | { kind: "not-found" }
  | { kind: "submitted" }
  /** Giáo viên đã hủy lượt này. */
  | { kind: "voided"; reason: string | null; assignmentId: string }
  | { kind: "in-progress"; view: AttemptView };

export async function loadAttemptView(studentId: string, attemptId: string, now: Date = new Date()): Promise<LoadAttemptResult> {
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, studentId },
    select: {
      id: true,
      status: true,
      startedAt: true,
      deadlineAt: true,
      questionOrder: true,
      voidReason: true,
      assignmentId: true,
      assignment: { select: { examId: true, durationMin: true, shuffleOptions: true, exam: { select: { title: true } } } },
      answers: { select: { questionId: true, selected: true, textAnswer: true } },
    },
  });
  if (!attempt) return { kind: "not-found" };
  if (attempt.status === "VOIDED") return { kind: "voided", reason: attempt.voidReason, assignmentId: attempt.assignmentId };
  if (attempt.status === "SUBMITTED") return { kind: "submitted" };
  if (isExpired(attempt.deadlineAt, now)) {
    await finalizeAttempt(attemptId, now);
    return { kind: "submitted" };
  }

  // Truy vấn câu hỏi chỉ chọn các trường an toàn: KHÔNG lấy isCorrect, correctText, explanation.
  const rows = await db.examQuestion.findMany({
    where: { examId: attempt.assignment.examId },
    orderBy: { position: "asc" },
    select: {
      points: true,
      question: {
        select: {
          id: true,
          type: true,
          content: true,
          imageUrl: true,
          options: { orderBy: { label: "asc" }, select: { id: true, label: true, content: true } },
        },
      },
    },
  });

  const order = Array.isArray(attempt.questionOrder) ? attempt.questionOrder.filter((x): x is string => typeof x === "string") : null;
  const answers: AttemptView["answers"] = {};
  for (const a of attempt.answers) answers[a.questionId] = { selected: a.selected, textAnswer: a.textAnswer };

  return {
    kind: "in-progress",
    view: {
      attemptId: attempt.id,
      title: attempt.assignment.exam.title,
      durationMin: attempt.assignment.durationMin,
      startedAt: attempt.startedAt.toISOString(),
      deadlineAt: attempt.deadlineAt.toISOString(),
      serverNow: now.toISOString(),
      questions: buildQuestionViews(rows, order, attempt.assignment.shuffleOptions, attempt.id),
      answers,
    },
  };
}

export type AttemptResult = {
  attemptId: string;
  assignmentId: string;
  title: string;
  attemptNo: number;
  maxAttempts: number;
  attemptsUsed: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
  answeredCount: number;
  startedAt: Date;
  submittedAt: Date;
  /** Bài đang mở (chưa đóng, không tạm đóng, đã tới giờ mở): còn lượt thì mới làm lại được. */
  assignmentOpen: boolean;
  /** Đề thuộc kho đề luyện tập công khai (để trang kết quả dẫn về kho đề thay vì lớp). */
  isPublic: boolean;
};

/** Kết quả tổng quát của một lượt đã nộp (chưa nộp thì trả null). Chi tiết từng câu là Giai đoạn 5. */
export async function getAttemptResult(studentId: string, attemptId: string, now: Date = new Date()): Promise<AttemptResult | null> {
  let attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: { status: true, deadlineAt: true } });
  if (!attempt) return null;
  // Quá hạn mà chưa ai chốt thì chốt luôn để học sinh thấy điểm.
  if (attempt.status === "IN_PROGRESS" && isExpired(attempt.deadlineAt, now)) {
    await finalizeAttempt(attemptId, now);
    attempt = await db.attempt.findFirst({ where: { id: attemptId, studentId }, select: { status: true, deadlineAt: true } });
  }
  if (!attempt || attempt.status !== "SUBMITTED") return null;

  const full = await db.attempt.findFirst({
    where: { id: attemptId, studentId },
    select: {
      id: true,
      assignmentId: true,
      attemptNo: true,
      score: true,
      startedAt: true,
      submittedAt: true,
      assignment: { select: { maxAttempts: true, isActive: true, isPublic: true, openAt: true, closeAt: true, exam: { select: { title: true, _count: { select: { questions: true } } } } } },
      answers: { select: { isCorrect: true, selected: true, textAnswer: true } },
    },
  });
  if (!full || full.submittedAt === null) return null;
  const grant = await db.attemptGrant.findUnique({
    where: { assignmentId_studentId: { assignmentId: full.assignmentId, studentId } },
    select: { extraAttempts: true, closeAt: true },
  });
  const effective = applyGrant(full.assignment, grant);

  const attemptsUsed = await db.attempt.count({ where: { assignmentId: full.assignmentId, studentId } });
  return {
    attemptId: full.id,
    assignmentId: full.assignmentId,
    title: full.assignment.exam.title,
    attemptNo: full.attemptNo,
    maxAttempts: effective.maxAttempts,
    attemptsUsed,
    score: full.score ?? 0,
    correctCount: full.answers.filter((a) => a.isCorrect === true).length,
    totalQuestions: full.assignment.exam._count.questions,
    answeredCount: full.answers.filter((a) => a.selected !== null || (a.textAnswer ?? "").trim() !== "").length,
    startedAt: full.startedAt,
    submittedAt: full.submittedAt,
    assignmentOpen: assignmentStatus(effective, now) === "OPEN",
    isPublic: full.assignment.isPublic,
  };
}

// ---------- Rời tab (chỉ ghi nhận) ----------

const MAX_TAB_LEAVES = 999;

export async function recordTabLeave(studentId: string, attemptId: string, now: Date = new Date()): Promise<void> {
  await db.attempt.updateMany({
    where: { id: attemptId, studentId, status: "IN_PROGRESS", deadlineAt: { gt: now }, tabLeaveCount: { lt: MAX_TAB_LEAVES } },
    data: { tabLeaveCount: { increment: 1 } },
  });
}

// ---------- Trang /join: xem thông tin bài theo mã ----------

export type JoinInfo =
  | { kind: "not-found" }
  /** Bài của lớp mà học sinh chưa tham gia: không lộ tên đề, chỉ báo lý do. */
  | { kind: "blocked"; message: string }
  | {
      kind: "ready";
      assignmentId: string;
      title: string;
      subjectName: string;
      className: string | null;
      questionCount: number;
      durationMin: number;
      maxAttempts: number;
      attemptsUsed: number;
      openAt: Date | null;
      closeAt: Date | null;
      status: AssignmentStatus;
      /** Có lượt đang làm dở có thể làm tiếp. */
      resumeAttemptId: string | null;
      canStart: boolean;
      /** Lý do không bắt đầu được (nếu có). */
      denyMessage: string | null;
    };

/** Chỉ đọc, không thay đổi dữ liệu. Mã sai định dạng không chạm tới CSDL. */
export async function getJoinInfo(studentId: string, rawCode: string, now: Date = new Date()): Promise<JoinInfo> {
  const code = normalizeCode(rawCode);
  if (!isValidCodeFormat(code)) return { kind: "not-found" };

  const found = await db.assignment.findUnique({
    where: { code },
    select: {
      id: true,
      isActive: true,
      openAt: true,
      closeAt: true,
      classId: true,
      maxAttempts: true,
      durationMin: true,
      class: { select: { name: true } },
      exam: { select: { title: true, subject: { select: { name: true } }, _count: { select: { questions: true } } } },
      attemptGrants: { where: { studentId }, select: { extraAttempts: true, closeAt: true } },
    },
  });
  if (!found) return { kind: "not-found" };
  const { attemptGrants, ...rest } = found;
  const a = applyGrant(rest, attemptGrants[0]);

  const membership = a.classId
    ? ((await db.classMember.findUnique({ where: { classId_studentId: { classId: a.classId, studentId } }, select: { status: true } }))?.status ?? null)
    : null;
  const attempts = await db.attempt.findMany({ where: { assignmentId: a.id, studentId }, select: { id: true, status: true, deadlineAt: true } });
  const resumable = attempts.find((t) => t.status === "IN_PROGRESS" && now < t.deadlineAt);

  const decision = decideStart({
    assignment: a,
    membership,
    attemptsUsed: attempts.length,
    hasResumable: Boolean(resumable),
    now,
  });

  if (decision.kind === "deny" && (decision.reason === "NOT_MEMBER" || decision.reason === "PENDING_MEMBER")) {
    return { kind: "blocked", message: denyMessage(decision.reason) };
  }

  return {
    kind: "ready",
    assignmentId: a.id,
    title: a.exam.title,
    subjectName: a.exam.subject.name,
    className: a.class?.name ?? null,
    questionCount: a.exam._count.questions,
    durationMin: a.durationMin,
    maxAttempts: a.maxAttempts,
    attemptsUsed: attempts.length,
    openAt: a.openAt,
    closeAt: a.closeAt,
    status: assignmentStatus(a, now),
    resumeAttemptId: decision.kind === "resume" && resumable ? resumable.id : null,
    canStart: decision.kind === "start" || decision.kind === "resume",
    denyMessage: decision.kind === "deny" ? denyMessage(decision.reason, decision.status) : null,
  };
}
