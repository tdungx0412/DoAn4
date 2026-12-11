import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { parseAnswerInput } from "@/lib/answer-validate";
import { buildQuestionViews, type ViewQuestion } from "@/lib/attempt-view";
import { db } from "@/lib/db";
import { firstUnanswered, learnAccess, learnFeedback, summarizeLearn, type LearnAccess, type LearnFeedback, type LearnSummary } from "@/lib/learn-rules";
import { renderMathToHtml } from "@/lib/math-html";

// Lõi "Luyện từng câu". Nhận studentId tường minh (Server Action bọc requireRole) để kiểm thử tích hợp gọi thẳng được.
// QUY TẮC AN TOÀN: đáp án đúng và lời giải chỉ xuất hiện cho câu ĐÃ trả lời; câu chưa trả lời đi qua buildQuestionViews (danh sách trắng).

export type LearnResult = LearnFeedback & { yourAnswer: { selected: unknown; textAnswer: string | null }; explanationHtml: string | null };
export type LearnQuestion = ViewQuestion & { result: LearnResult | null };
export type LearnSession =
  | { kind: "ok"; assignmentId: string; title: string; questions: LearnQuestion[]; startIndex: number; summary: LearnSummary }
  | { kind: "denied"; reason: LearnDenyReason };
export type AnswerOutcome =
  | { ok: true; questionId: string; result: LearnResult; summary: LearnSummary }
  | { ok: false; message: string; /** Phiên đăng nhập đã hết: trình duyệt hiện link đăng nhập lại. */ needLogin?: boolean };

/** Lý do không mở được phiên luyện: theo quy tắc (learnAccess), bài không tồn tại, hoặc đề chưa có câu nào. */
export type LearnDenyReason = Exclude<LearnAccess, "ok"> | "not_found" | "empty";

const DENY_MESSAGE: Record<LearnDenyReason, string> = {
  empty: "Đề này chưa có câu hỏi nào để luyện.",
  need_attempt: "Hãy làm bài một lần trước khi luyện từng câu.",
  closed: "Đề này đang tạm đóng.",
  answers_hidden: "Đề này không cho xem đáp án nên không có chế độ luyện từng câu.",
  not_practice: "Không tìm thấy đề luyện tập.",
  not_found: "Không tìm thấy đề luyện tập.",
};
export const learnDenyMessage = (reason: LearnDenyReason) => DENY_MESSAGE[reason];

/** Kiểm quyền luyện: trả bài giao (examId, tiêu đề) nếu được phép. */
async function checkAccess(studentId: string, assignmentId: string) {
  const a = await db.assignment.findUnique({
    where: { id: assignmentId },
    select: { isPublic: true, isActive: true, classId: true, showAnswers: true, examId: true, exam: { select: { title: true } } },
  });
  if (!a) return { ok: false as const, reason: "not_found" as const };
  const submitted = await db.attempt.count({ where: { assignmentId, studentId, status: "SUBMITTED" } });
  const access = learnAccess(a, submitted);
  if (access !== "ok") return { ok: false as const, reason: access };
  return { ok: true as const, examId: a.examId, title: a.exam.title };
}

/** Câu hỏi của đề theo thứ tự; trường đáp án/lời giải chỉ dùng nội bộ để dựng kết quả câu đã trả lời. */
async function examQuestions(examId: string) {
  return db.examQuestion.findMany({
    where: { examId },
    orderBy: { position: "asc" },
    select: {
      points: true,
      question: {
        select: {
          id: true,
          type: true,
          content: true,
          imageUrl: true,
          correctText: true,
          explanation: true,
          options: { orderBy: { label: "asc" }, select: { id: true, label: true, content: true, isCorrect: true } },
        },
      },
    },
  });
}
type ExamQuestionRow = Awaited<ReturnType<typeof examQuestions>>[number]["question"];

function toResult(q: ExamQuestionRow, answer: { selected: unknown; textAnswer: string | null }, isCorrect: boolean): LearnResult {
  const fb = learnFeedback({ id: q.id, type: q.type, correctText: q.correctText, options: q.options }, answer);
  // isCorrect lấy theo dòng đã lưu (kết quả đã chốt), phần còn lại (đáp án đúng) dựng lại từ câu hỏi.
  return { ...fb, isCorrect, yourAnswer: answer, explanationHtml: q.explanation ? renderMathToHtml(q.explanation) : null };
}

async function myAnswers(studentId: string, assignmentId: string) {
  return db.practiceAnswer.findMany({
    where: { studentId, assignmentId },
    select: { questionId: true, selected: true, textAnswer: true, isCorrect: true },
  });
}

export async function getLearnSession(studentId: string, assignmentId: string): Promise<LearnSession> {
  const access = await checkAccess(studentId, assignmentId);
  if (!access.ok) return { kind: "denied", reason: access.reason };

  const rows = await examQuestions(access.examId);
  // Phiên rỗng sẽ làm trang luyện đọc câu đầu tiên không tồn tại: báo ngay từ máy chủ.
  if (rows.length === 0) return { kind: "denied", reason: "empty" };
  const answers = await myAnswers(studentId, assignmentId);
  const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
  // Danh sách trắng: chỉ chép các trường hiển thị, KHÔNG có isCorrect/correctText/explanation. Không xáo đáp án.
  const views = buildQuestionViews(
    rows.map((r) => ({ points: r.points, question: { id: r.question.id, type: r.question.type, content: r.question.content, imageUrl: r.question.imageUrl, options: r.question.options.map((o) => ({ id: o.id, label: o.label, content: o.content })) } })),
    null,
    false,
    "",
  );
  const questions: LearnQuestion[] = views.map((v, i) => {
    const a = byQuestion.get(v.id);
    return { ...v, result: a ? toResult(rows[i].question, { selected: a.selected, textAnswer: a.textAnswer }, a.isCorrect) : null };
  });
  const ids = questions.map((q) => q.id);
  return {
    kind: "ok",
    assignmentId,
    title: access.title,
    questions,
    startIndex: firstUnanswered(ids, new Set(byQuestion.keys())),
    summary: summarizeLearn(ids, answers),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function answerPracticeQuestion(studentId: string, assignmentId: string, questionId: string, raw: unknown): Promise<AnswerOutcome> {
  const access = await checkAccess(studentId, assignmentId);
  if (!access.ok) return { ok: false, message: DENY_MESSAGE[access.reason] };

  const rows = await examQuestions(access.examId);
  const q = rows.find((r) => r.question.id === questionId)?.question;
  if (!q) return { ok: false, message: "Câu trả lời không hợp lệ." };

  const summaryOf = async () => summarizeLearn(rows.map((r) => r.question.id), await myAnswers(studentId, assignmentId));

  // Đã trả lời rồi: trả kết quả đã chốt, không ghi đè (kể cả khi lần này gửi đáp án khác).
  const existing = await db.practiceAnswer.findUnique({ where: { studentId_assignmentId_questionId: { studentId, assignmentId, questionId } } });
  if (existing) {
    return { ok: true, questionId, result: toResult(q, { selected: existing.selected, textAnswer: existing.textAnswer }, existing.isCorrect), summary: await summaryOf() };
  }

  const parsed = parseAnswerInput(q, raw);
  if (!parsed.ok) return { ok: false, message: "Câu trả lời không hợp lệ." };
  if (parsed.selected === null && parsed.textAnswer === null) return { ok: false, message: "Hãy chọn đáp án trước khi kiểm tra." };

  const answer = { selected: parsed.selected, textAnswer: parsed.textAnswer };
  const fb = learnFeedback({ id: q.id, type: q.type, correctText: q.correctText, options: q.options }, answer);
  try {
    await db.practiceAnswer.create({
      data: { studentId, assignmentId, questionId, selected: parsed.selected ?? Prisma.DbNull, textAnswer: parsed.textAnswer, isCorrect: fb.isCorrect },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Hai tab (hoặc bấm đúp) cùng gửi: dòng của lần kia đã thắng, trả đúng kết quả đã chốt đó.
    const won = await db.practiceAnswer.findUniqueOrThrow({ where: { studentId_assignmentId_questionId: { studentId, assignmentId, questionId } } });
    return { ok: true, questionId, result: toResult(q, { selected: won.selected, textAnswer: won.textAnswer }, won.isCorrect), summary: await summaryOf() };
  }
  return { ok: true, questionId, result: toResult(q, answer, fb.isCorrect), summary: await summaryOf() };
}

/** Luyện lại từ đầu: chỉ xóa tiến độ của CHÍNH học sinh trong đề này. */
export async function resetLearnProgress(studentId: string, assignmentId: string): Promise<void> {
  await db.practiceAnswer.deleteMany({ where: { studentId, assignmentId } });
}
