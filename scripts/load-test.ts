/**
 * Kiểm thử tải: N học sinh (mặc định 100) CÙNG LÚC làm một đề 40 câu trên CSDL thật.
 * Mỗi học sinh bắt đầu bài, lưu lần lượt từng câu (như bấm trên trình duyệt), rồi tất cả nộp CÙNG LÚC (như lúc hết giờ).
 * Đo thời gian từng thao tác, đếm lỗi, và kiểm tra điểm đã chấm khớp với chấm lại từ đáp án đã lưu.
 * Cuối cùng đo thời gian giáo viên mở bảng điểm và trang chủ.
 *
 * Chạy:  npm run test:load            (100 học sinh)
 *        npm run test:load -- 200     (số học sinh khác)
 *        npm run test:load -- 300 --keep   (giữ lại dữ liệu để xem EXPLAIN), rồi  npm run test:load -- --clear
 *
 * Đo ở tầng xử lý máy chủ + CSDL (gọi thẳng các hàm lõi), KHÔNG tính mạng và dựng giao diện.
 *
 * AN TOÀN: chỉ tạo và chỉ xóa dữ liệu của tài khoản email đuôi @load.local; không đụng bảng môn học;
 * từ chối chạy khi NODE_ENV=production.
 */
import "dotenv/config";
import { hashSync } from "bcryptjs";
import { db } from "../src/lib/db";
import { saveAnswer, startAttempt, submitAttempt } from "../src/lib/attempts";
import { getAssignmentResults } from "../src/lib/gradebook";
import { getTeacherDashboard } from "../src/lib/dashboard";
import { gradeAttempt, type GradingAnswer } from "../src/lib/grading";

if (process.env.NODE_ENV === "production") {
  console.error("Từ chối chạy: kiểm thử tải không được chạy khi NODE_ENV=production.");
  process.exit(1);
}

const DOMAIN = "@load.local";
const ARGS = process.argv.slice(2);
const N = Math.max(1, Math.min(500, Number(ARGS.find((a) => /^\d+$/.test(a))) || 100));
const KEEP = ARGS.includes("--keep");
const CLEAR_ONLY = ARGS.includes("--clear");
const SC = 28, TF = 6, SA = 6; // 40 câu

async function cleanup() {
  const ids = (await db.user.findMany({ where: { email: { endsWith: DOMAIN } }, select: { id: true } })).map((u) => u.id);
  if (ids.length === 0) return 0;
  await db.attempt.deleteMany({ where: { OR: [{ studentId: { in: ids } }, { assignment: { exam: { ownerId: { in: ids } } } }] } });
  await db.assignment.deleteMany({ where: { exam: { ownerId: { in: ids } } } });
  await db.exam.deleteMany({ where: { ownerId: { in: ids } } });
  await db.question.deleteMany({ where: { authorId: { in: ids } } });
  await db.class.deleteMany({ where: { teacherId: { in: ids } } });
  return (await db.user.deleteMany({ where: { id: { in: ids } } })).count;
}

function stats(ms: number[]) {
  const s = [...ms].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0;
  const avg = s.reduce((x, y) => x + y, 0) / Math.max(1, s.length);
  return `n=${s.length}  tb=${avg.toFixed(0)}ms  p50=${at(0.5).toFixed(0)}ms  p95=${at(0.95).toFixed(0)}ms  max=${(s[s.length - 1] ?? 0).toFixed(0)}ms`;
}

async function timed<T>(list: number[], fn: () => Promise<T>): Promise<T> {
  const t = performance.now();
  try {
    return await fn();
  } finally {
    list.push(performance.now() - t);
  }
}

async function main() {
  const removedBefore = await cleanup();
  if (CLEAR_ONLY) {
    console.log(`Đã dọn ${removedBefore} tài khoản thử (${DOMAIN}).`);
    return;
  }
  const toan = await db.subject.findUniqueOrThrow({ where: { name: "Toán" } });
  const h = hashSync("x", 4);
  const teacher = await db.user.create({ data: { email: "gv" + DOMAIN, name: "GV tải", role: "TEACHER", passwordHash: h } });
  await db.user.createMany({
    data: Array.from({ length: N }, (_, i) => ({ email: `hs${i}${DOMAIN}`, name: `Học sinh ${i}`, role: "STUDENT" as const, passwordHash: h })),
  });
  const students = await db.user.findMany({ where: { email: { endsWith: DOMAIN }, role: "STUDENT" }, select: { id: true } });

  const base = { authorId: teacher.id, subjectId: toan.id, level: "THONG_HIEU" as const, content: "Câu hỏi tải $x^2$" };
  const qs: { id: string; type: string; options: { id: string }[] }[] = [];
  for (let i = 0; i < SC; i++) {
    qs.push(await db.question.create({ data: { ...base, type: "SINGLE_CHOICE", options: { create: ["A", "B", "C", "D"].map((l) => ({ label: l, content: l, isCorrect: l === "B" })) } }, include: { options: true } }));
  }
  for (let i = 0; i < TF; i++) {
    qs.push(await db.question.create({ data: { ...base, type: "TRUE_FALSE", options: { create: ["a", "b", "c", "d"].map((l, k) => ({ label: l, content: l, isCorrect: k % 2 === 0 })) } }, include: { options: true } }));
  }
  for (let i = 0; i < SA; i++) {
    qs.push(await db.question.create({ data: { ...base, type: "SHORT_ANSWER", correctText: "12.5" }, include: { options: true } }));
  }
  const exam = await db.exam.create({
    data: { ownerId: teacher.id, subjectId: toan.id, title: "Đề tải 40 câu", questions: { create: qs.map((q, i) => ({ questionId: q.id, position: i + 1, points: 0.25 })) } },
  });
  const assignment = await db.assignment.create({
    data: { examId: exam.id, code: "LOADT2", durationMin: 60, maxAttempts: 1, shuffleQuestions: true, shuffleOptions: true },
  });

  console.log(`Kiểm thử tải: ${N} học sinh cùng làm đề ${qs.length} câu (kết nối CSDL dùng chung một tiến trình).`);
  const tStart: number[] = [], tSave: number[] = [], tSubmit: number[] = [];
  let errors = 0;
  const errorKinds = new Map<string, number>();
  const fail = (e: unknown) => {
    errors++;
    const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "lỗi khác";
    errorKinds.set(code, (errorKinds.get(code) ?? 0) + 1);
  };

  // Đáp án ngẫu nhiên nhưng cố định theo học sinh để chấm lại được.
  const answerFor = (si: number, qi: number): unknown => {
    const q = qs[qi];
    const r = (si * 31 + qi * 17) % 7;
    if (q.type === "SINGLE_CHOICE") return q.options[r % 4].id;
    if (q.type === "TRUE_FALSE") return Object.fromEntries(q.options.map((o, k) => [o.id, (r + k) % 3 !== 0]));
    return r < 3 ? "12,5" : String(r);
  };

  // 1) Cùng bắt đầu và cùng lưu đáp án (mỗi học sinh lưu tuần tự từng câu).
  const wall1 = performance.now();
  const attemptIds = await Promise.all(
    students.map(async (s, si) => {
      const r = await timed(tStart, () => startAttempt(s.id, assignment.id)).catch((e) => (fail(e), null));
      if (!r || !r.ok) {
        if (r) fail({ code: r.reason });
        return null;
      }
      for (let qi = 0; qi < qs.length; qi++) {
        const res = await timed(tSave, () => saveAnswer(s.id, r.attemptId, qs[qi].id, answerFor(si, qi))).catch((e) => (fail(e), null));
        if (res && !res.ok) fail({ code: res.reason });
      }
      return r.attemptId;
    }),
  );
  const wallSave = performance.now() - wall1;

  // 2) Tất cả nộp CÙNG LÚC (tình huống nặng nhất: hết giờ).
  const wall2 = performance.now();
  await Promise.all(
    students.map(async (s, si) => {
      const id = attemptIds[si];
      if (!id) return;
      const res = await timed(tSubmit, () => submitAttempt(s.id, id)).catch((e) => (fail(e), null));
      if (res && !res.ok) fail({ code: "NOT_FOUND" });
    }),
  );
  const wallSubmit = performance.now() - wall2;

  // 3) Chấm lại độc lập từ đáp án đã lưu để chắc điểm không lệch khi chạy song song.
  const examQs = await db.examQuestion.findMany({
    where: { examId: exam.id },
    select: { points: true, question: { select: { id: true, type: true, correctText: true, options: { select: { id: true, isCorrect: true } } } } },
  });
  const gq = examQs.map((e) => ({ id: e.question.id, type: e.question.type, points: e.points, correctText: e.question.correctText, options: e.question.options }));
  const done = await db.attempt.findMany({
    where: { assignmentId: assignment.id },
    select: { status: true, score: true, answers: { select: { questionId: true, selected: true, textAnswer: true } } },
  });
  let mismatched = 0;
  for (const a of done) {
    const map: Record<string, GradingAnswer> = {};
    for (const x of a.answers) map[x.questionId] = { selected: x.selected, textAnswer: x.textAnswer };
    if (a.status !== "SUBMITTED" || a.score !== gradeAttempt(gq, map).score10 || a.answers.length !== qs.length) mismatched++;
  }

  // 4) Giáo viên mở bảng điểm và trang chủ khi đã có N bài nộp.
  const tBook: number[] = [], tDash: number[] = [];
  for (let i = 0; i < 3; i++) {
    await timed(tBook, () => getAssignmentResults(teacher.id, assignment.id));
    await timed(tDash, () => getTeacherDashboard(teacher.id));
  }

  console.log(`Bắt đầu bài      : ${stats(tStart)}`);
  console.log(`Lưu một câu      : ${stats(tSave)}`);
  console.log(`Nộp bài (cùng lúc): ${stats(tSubmit)}`);
  console.log(`Bảng điểm GV     : ${stats(tBook)}`);
  console.log(`Trang chủ GV     : ${stats(tDash)}`);
  console.log(`Thời gian thực   : lưu ${N * qs.length} câu trong ${(wallSave / 1000).toFixed(1)}s; ${N} bài nộp cùng lúc xong trong ${(wallSubmit / 1000).toFixed(1)}s`);
  if (errorKinds.size > 0) console.log(`Loại lỗi: ${[...errorKinds].map(([k, v]) => `${k}×${v}`).join(", ")}`);
  console.log(`Lỗi: ${errors}   Bài nộp: ${done.filter((d) => d.status === "SUBMITTED").length}/${N}   Điểm lệch so với chấm lại: ${mismatched}`);
  if (errors > 0 || mismatched > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (CLEAR_ONLY) {
      // đã dọn và báo ở main()
    } else if (KEEP) {
      console.log(`Giữ lại dữ liệu thử (${DOMAIN}). Xóa bằng: npm run test:load -- --clear`);
    } else {
      const removed = await cleanup().catch(() => -1);
      console.log(`Đã dọn ${removed} tài khoản thử (${DOMAIN}).`);
    }
    await db.$disconnect();
  });
