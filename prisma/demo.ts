/**
 * Tạo dữ liệu mẫu để demo/bảo vệ đồ án: giáo viên, học sinh, lớp, câu hỏi Toán thật, đề, bài giao và kết quả.
 *
 * Chạy:  npm run db:demo          (tạo lại dữ liệu demo)
 *         npm run db:demo:clear    (chỉ xóa dữ liệu demo, không tạo mới)
 *
 * AN TOÀN:
 *  - Chỉ tạo và chỉ xóa dữ liệu thuộc tài khoản có email đuôi @demo.local (chạy lại nhiều lần được).
 *  - Không đụng tới dữ liệu thật và bảng môn học. Nếu học sinh thật đã làm bài của tài khoản demo (ví dụ ETAP44, kho đề)
 *    thì DỪNG, không xóa gì; thêm --force để vẫn chạy (npm run db:demo -- --force), dữ liệu của các bạn đó sẽ mất.
 *  - Từ chối chạy khi NODE_ENV=production.
 *  - Mật khẩu demo là giá trị cố định, CHỈ dùng trên máy của bạn, không bao giờ dùng trên trang thật.
 */
import "dotenv/config";
import { hashSync } from "bcryptjs";
import { db } from "../src/lib/db";
import { saveAnswer, startAttempt, submitAttempt } from "../src/lib/attempts";
import { answerPracticeQuestion } from "../src/lib/learn";
import { PRACTICE_OWNER_EMAIL, seedPractice } from "./practice-seed";

if (process.env.NODE_ENV === "production") {
  console.error("Từ chối chạy: script demo không được chạy khi NODE_ENV=production.");
  process.exit(1);
}

const DOMAIN = "@demo.local";
export const DEMO_PASSWORD = "Demo@12345";

// Có học sinh thật đã làm bài của giáo viên demo (kể cả kho đề) thì dừng; --force để vẫn xóa.
const force = process.argv.includes("--force");

/**
 * Dọn dữ liệu demo xóa mọi lượt làm trên bài giao của tài khoản demo, kể cả lượt của học sinh THẬT (ví dụ vào bài
 * ETAP44 bằng mã, hoặc làm kho đề). Có dữ liệu như vậy thì dừng, trừ khi chạy kèm --force.
 */
async function guardRealStudents() {
  const onDemo = { exam: { owner: { email: { endsWith: DOMAIN } } } };
  const notDemo = { NOT: { email: { endsWith: DOMAIN } } };
  const [attempts, practiceAnswers] = await Promise.all([
    db.attempt.count({ where: { assignment: onDemo, student: notDemo } }),
    db.practiceAnswer.count({ where: { assignment: onDemo, student: notDemo } }),
  ]);
  if (attempts + practiceAnswers === 0 || force) return;
  throw new Error(
    `Dừng lại: bài giao của tài khoản demo đang có ${attempts} lượt làm và ${practiceAnswers} câu luyện của học sinh thật (không phải ${DOMAIN}). ` +
      "Dọn dữ liệu demo sẽ XÓA các dữ liệu này. Nếu chắc chắn, chạy lại kèm --force (ví dụ: npm run db:demo -- --force).",
  );
}

async function cleanup() {
  const ids = (await db.user.findMany({ where: { email: { endsWith: DOMAIN } }, select: { id: true } })).map((u) => u.id);
  if (ids.length === 0) return 0;
  await guardRealStudents();
  await db.attempt.deleteMany({ where: { OR: [{ studentId: { in: ids } }, { assignment: { exam: { ownerId: { in: ids } } } }] } });
  await db.assignment.deleteMany({ where: { exam: { ownerId: { in: ids } } } });
  await db.exam.deleteMany({ where: { ownerId: { in: ids } } });
  await db.question.deleteMany({ where: { authorId: { in: ids } } });
  await db.class.deleteMany({ where: { teacherId: { in: ids } } });
  return (await db.user.deleteMany({ where: { id: { in: ids } } })).count;
}

/** Số giả ngẫu nhiên cố định trong [0,1) theo chuỗi: chạy lại demo luôn ra cùng kết quả. */
function rnd(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 100000) / 100000;
}

type Q = {
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
  topic: string;
  level: "NHAN_BIET" | "THONG_HIEU" | "VAN_DUNG" | "VAN_DUNG_CAO";
  content: string;
  /** SINGLE: 4 đáp án A-D; TRUE_FALSE: 4 ý a-d */
  options?: string[];
  /** SINGLE: chữ cái đúng; TRUE_FALSE: chuỗi Đ/S cho a-d, ví dụ "ĐĐĐS"; SHORT: số */
  answer: string;
  explanation: string;
};

const QUESTIONS: Q[] = [
  { type: "SINGLE_CHOICE", topic: "Hàm số", level: "NHAN_BIET", content: "Tập xác định của hàm số $y=\\sqrt{x-2}$ là", options: ["$(2;+\\infty)$", "$[2;+\\infty)$", "$(-\\infty;2]$", "$\\mathbb{R}$"], answer: "B", explanation: "Căn thức có nghĩa khi $x-2\\ge 0$, tức $x\\ge 2$." },
  { type: "SINGLE_CHOICE", topic: "Hàm số", level: "NHAN_BIET", content: "Đạo hàm của hàm số $y=x^3-3x$ là", options: ["$3x^2-3$", "$3x^2+3$", "$x^2-3$", "$3x-3$"], answer: "A", explanation: "$(x^3)'=3x^2$ và $(3x)'=3$." },
  { type: "SINGLE_CHOICE", topic: "Hàm số", level: "THONG_HIEU", content: "Giá trị nhỏ nhất của hàm số $y=x^2-4x+3$ trên $\\mathbb{R}$ là", options: ["$-1$", "$0$", "$3$", "$-4$"], answer: "A", explanation: "Viết $y=(x-2)^2-1\\ge -1$, dấu bằng khi $x=2$." },
  { type: "SINGLE_CHOICE", topic: "Mũ và logarit", level: "NHAN_BIET", content: "Nghiệm của phương trình $2^x=8$ là", options: ["$2$", "$3$", "$4$", "$8$"], answer: "B", explanation: "$8=2^3$ nên $x=3$." },
  { type: "SINGLE_CHOICE", topic: "Mũ và logarit", level: "THONG_HIEU", content: "Giá trị của $\\log_2 32$ bằng", options: ["$4$", "$6$", "$5$", "$16$"], answer: "C", explanation: "$32=2^5$ nên $\\log_2 32=5$." },
  { type: "SINGLE_CHOICE", topic: "Cấp số", level: "THONG_HIEU", content: "Cho cấp số cộng $(u_n)$ có $u_1=2$, công sai $d=3$. Giá trị $u_5$ bằng", options: ["$14$", "$17$", "$11$", "$20$"], answer: "A", explanation: "$u_5=u_1+4d=2+12=14$." },
  { type: "SINGLE_CHOICE", topic: "Hình học không gian", level: "NHAN_BIET", content: "Thể tích khối lập phương có cạnh bằng $3$ là", options: ["$9$", "$27$", "$18$", "$81$"], answer: "B", explanation: "$V=a^3=3^3=27$." },
  { type: "SINGLE_CHOICE", topic: "Phương trình", level: "NHAN_BIET", content: "Số nghiệm thực của phương trình $x^2-5x+6=0$ là", options: ["$0$", "$1$", "$2$", "$3$"], answer: "C", explanation: "$\\Delta=1>0$ nên có hai nghiệm $x=2$ và $x=3$." },
  { type: "TRUE_FALSE", topic: "Hàm số", level: "VAN_DUNG", content: "Cho hàm số $f(x)=x^3-3x^2+2$. Xét các mệnh đề sau:", options: ["$f'(x)=3x^2-6x$", "Hàm số nghịch biến trên khoảng $(0;2)$", "$f(2)=-2$", "Hàm số đạt cực đại tại $x=2$"], answer: "ĐĐĐS", explanation: "$f'(x)=3x(x-2)<0$ trên $(0;2)$; $f(2)=8-12+2=-2$; hàm số đạt cực đại tại $x=0$ và cực tiểu tại $x=2$." },
  { type: "TRUE_FALSE", topic: "Hàm số", level: "VAN_DUNG", content: "Cho hàm số $y=\\dfrac{x+1}{x-1}$. Xét các mệnh đề sau:", options: ["Tập xác định là $\\mathbb{R}\\setminus\\{1\\}$", "Đồ thị có tiệm cận đứng $x=1$", "Đồ thị có tiệm cận ngang $y=1$", "Hàm số đồng biến trên từng khoảng xác định"], answer: "ĐĐĐS", explanation: "$y'=\\dfrac{-2}{(x-1)^2}<0$ nên hàm số nghịch biến trên từng khoảng xác định." },
  { type: "SHORT_ANSWER", topic: "Biểu thức", level: "NHAN_BIET", content: "Tính giá trị biểu thức $\\sqrt{49}+3^2$.", answer: "16", explanation: "$7+9=16$." },
  { type: "SHORT_ANSWER", topic: "Hàm số", level: "THONG_HIEU", content: "Cho $f(x)=2x+1$. Tính $f(2{,}5)$.", answer: "6", explanation: "$f(2{,}5)=2\\cdot 2{,}5+1=6$." },
  { type: "SHORT_ANSWER", topic: "Tích phân", level: "VAN_DUNG", content: "Tính $\\displaystyle\\int_0^2 x\\,dx$.", answer: "2", explanation: "$\\left.\\dfrac{x^2}{2}\\right|_0^2=2$." },
  { type: "SHORT_ANSWER", topic: "Cấp số", level: "VAN_DUNG", content: "Cho cấp số nhân có $u_1=3$, công bội $q=2$. Tính tổng $4$ số hạng đầu.", answer: "45", explanation: "$3+6+12+24=45$." },
];

async function main() {
  if (process.argv.includes("--clear")) {
    console.log(`Đã xóa dữ liệu demo (${await cleanup()} tài khoản @demo.local).`);
    return;
  }
  const removed = await cleanup();
  if (removed) console.log(`Đã xóa dữ liệu demo cũ (${removed} tài khoản).`);

  const hash = hashSync(DEMO_PASSWORD, 10);
  const mk = (email: string, name: string, role: "TEACHER" | "STUDENT") =>
    db.user.create({ data: { email: `${email}${DOMAIN}`, name, role, passwordHash: hash } });

  const gv = await mk("gv.hoa", "Nguyễn Thị Hoa", "TEACHER");
  const gv2 = await mk("gv.nam", "Trần Văn Nam", "TEACHER");
  const NAMES = ["Lê Minh An", "Phạm Gia Bảo", "Nguyễn Thùy Chi", "Trần Quốc Dũng", "Hoàng Thị Em", "Vũ Hải Phong", "Đặng Khánh Giang", "Bùi Thanh Hà", "Ngô Đức Huy", "Đỗ Mai Khanh", "Lý Gia Linh", "Phan Tuấn Minh"];
  const students: Awaited<ReturnType<typeof mk>>[] = [];
  for (let i = 0; i < NAMES.length; i++) students.push(await mk(`hs${String(i + 1).padStart(2, "0")}`, NAMES[i], "STUDENT"));

  const toan = await db.subject.findUniqueOrThrow({ where: { name: "Toán" } });
  const ly = await db.subject.findUniqueOrThrow({ where: { name: "Vật lí" } });

  // ----- Ngân hàng câu hỏi -----
  const created: Awaited<ReturnType<typeof db.question.create>>[] = [];
  for (const q of QUESTIONS) {
    let options: { label: string; content: string; isCorrect: boolean }[] = [];
    if (q.type === "SINGLE_CHOICE") options = (q.options ?? []).map((c, i) => ({ label: "ABCD"[i], content: c, isCorrect: "ABCD"[i] === q.answer }));
    if (q.type === "TRUE_FALSE") options = (q.options ?? []).map((c, i) => ({ label: "abcd"[i], content: c, isCorrect: q.answer[i] === "Đ" }));
    created.push(
      await db.question.create({
        data: {
          authorId: gv.id, subjectId: toan.id, type: q.type, level: q.level, topic: q.topic,
          content: q.content, explanation: q.explanation,
          correctText: q.type === "SHORT_ANSWER" ? q.answer : null,
          options: { create: options },
        },
      }),
    );
  }
  // GV khác có câu hỏi riêng (để thấy mỗi giáo viên chỉ thấy dữ liệu của mình)
  await db.question.create({ data: { authorId: gv2.id, subjectId: ly.id, type: "SINGLE_CHOICE", level: "NHAN_BIET", content: "Đơn vị của lực trong hệ SI là", options: { create: [["A", "Jun"], ["B", "Niutơn"], ["C", "Oát"], ["D", "Pascan"]].map(([l, c]) => ({ label: l, content: c, isCorrect: l === "B" })) } } });

  // ----- Đề thi -----
  const byIndex = (idx: number[], points: number[]) => idx.map((k, i) => ({ questionId: created[k].id, position: i + 1, points: points[i] }));
  const e1 = await db.exam.create({ data: { ownerId: gv.id, subjectId: toan.id, title: "Toán – Kiểm tra 15 phút (Hàm số và Mũ)", description: "Kiểm tra nhanh đầu giờ.", questions: { create: byIndex([0, 1, 2, 3, 8, 10], [1.5, 1.5, 1.5, 1.5, 2, 2]) } } });
  const e2 = await db.exam.create({ data: { ownerId: gv.id, subjectId: toan.id, title: "Toán – Đề thử THPT số 1", description: "8 câu chọn 1 + 2 câu Đúng/Sai + 4 câu trả lời ngắn.", questions: { create: created.map((q, i) => ({ questionId: q.id, position: i + 1, points: QUESTIONS[i].type === "SINGLE_CHOICE" ? 0.5 : QUESTIONS[i].type === "TRUE_FALSE" ? 1 : 1 })) } } });
  await db.exam.create({ data: { ownerId: gv.id, subjectId: toan.id, title: "Toán – Đề đang soạn (chưa giao)", questions: { create: byIndex([4, 5, 6], [3, 3, 4]) } } });

  // ----- Lớp -----
  const cls = await db.class.create({ data: { teacherId: gv.id, subjectId: toan.id, name: "12A1 – Toán", schoolYear: "2026-2027", joinCode: "MATH22", autoApprove: false } });
  await db.classMember.createMany({ data: students.slice(0, 10).map((s) => ({ classId: cls.id, studentId: s.id, status: "APPROVED" as const })) });
  await db.classMember.create({ data: { classId: cls.id, studentId: students[10].id, status: "PENDING" } });
  await db.class.create({ data: { teacherId: gv2.id, name: "11B2 – Vật lí", schoolYear: "2026-2027", joinCode: "PHYS22" } });

  // ----- Bài giao -----
  const mkA = (code: string, examId: string, extra: object = {}) => db.assignment.create({ data: { examId, code, durationMin: 30, maxAttempts: 2, ...extra } });
  // BAKT22 chỉ cho làm 1 lần: chế độ "hiện đáp án ngay" chỉ hiện khi học sinh đã dùng hết lượt (xem answer-visibility.ts).
  const a1 = await mkA("BAKT22", e1.id, { classId: cls.id, durationMin: 15, maxAttempts: 1, shuffleQuestions: true, shuffleOptions: true, showAnswers: "AFTER_SUBMIT" });
  const a2 = await mkA("THUK33", e2.id, { classId: cls.id, durationMin: 90, maxAttempts: 1, showAnswers: "AFTER_CLOSE", closeAt: new Date(Date.now() + 7 * 86400_000) });
  const a3 = await mkA("ETAP44", e1.id, { durationMin: 20, showAnswers: "NEVER" });
  const a4 = await mkA("KTCU55", e1.id, { classId: cls.id, durationMin: 15, showAnswers: "AFTER_CLOSE" });

  // ----- Kết quả -----
  const skill = [0.95, 0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25, 0.6, 0.5, 0.5, 0.8];
  const letters = (q: { options: { id: string; label: string; isCorrect: boolean }[] }, correct: boolean, tag: string) => {
    const pool = q.options.filter((o) => o.isCorrect === correct);
    return pool[Math.floor(rnd(tag) * pool.length)] ?? q.options[0];
  };

  async function takeExam(si: number, assignmentId: string, examId: string, opts: { submit?: boolean; daysAgo?: number; closed?: boolean } = {}) {
    const st = students[si];
    const r = await startAttempt(st.id, assignmentId);
    if (!r.ok) throw new Error(`${st.email}: ${r.message}`);
    const eqs = await db.examQuestion.findMany({ where: { examId }, select: { question: { include: { options: true } } } });
    const total = eqs.length;
    for (let k = 0; k < total; k++) {
      // câu cuối bỏ trống với một số học sinh để có "chưa làm"
      if (k === total - 1 && rnd(`skip|${st.id}|${assignmentId}`) < 0.2) continue;
      const q = eqs[k].question;
      const tag = `${st.id}|${assignmentId}|${q.id}`;
      const good = rnd(tag) < skill[si];
      if (q.type === "SINGLE_CHOICE") {
        await saveAnswer(st.id, r.attemptId, q.id, letters(q, good, tag + "o").id);
      } else if (q.type === "TRUE_FALSE") {
        const map: Record<string, boolean> = {};
        q.options.forEach((o, i) => { map[o.id] = good || rnd(tag + i) > 0.4 ? o.isCorrect : !o.isCorrect; });
        await saveAnswer(st.id, r.attemptId, q.id, map);
      } else {
        await saveAnswer(st.id, r.attemptId, q.id, good ? q.correctText : String(Math.round(rnd(tag + "t") * 40)));
      }
    }
    if (opts.submit === false) return r.attemptId;
    await submitAttempt(st.id, r.attemptId);

    // Làm cho thời gian nộp và thời gian làm trông thật
    const asg = await db.assignment.findUniqueOrThrow({ where: { id: assignmentId }, select: { durationMin: true } });
    const submittedAt = new Date(Date.now() - (opts.daysAgo ?? 1 + Math.floor(rnd(`d|${st.id}|${assignmentId}`) * 3)) * 86400_000 - rnd(`h|${st.id}`) * 6 * 3600_000);
    const minutes = Math.max(3, Math.round(asg.durationMin * (0.35 + rnd(`m|${st.id}|${assignmentId}`) * 0.55)));
    await db.attempt.update({
      where: { id: r.attemptId },
      data: { submittedAt, startedAt: new Date(submittedAt.getTime() - minutes * 60_000), tabLeaveCount: Math.floor(rnd(`t|${st.id}|${assignmentId}`) * 5) },
    });
    return r.attemptId;
  }

  // a1: 8 học sinh nộp, hs09 đang làm dở, hs10 chưa làm
  for (let i = 0; i < 8; i++) await takeExam(i, a1.id, e1.id);
  await takeExam(8, a1.id, e1.id, { submit: false });
  // a2: 5 học sinh đầu đã nộp, chế độ "hiện đáp án sau khi đóng" nên chưa xem được đáp án
  for (let i = 0; i < 5; i++) await takeExam(i, a2.id, e2.id);
  // a3: mở cho mọi người có mã, hs12 (ngoài lớp) và hs02 đã làm
  await takeExam(11, a3.id, e1.id);
  await takeExam(1, a3.id, e1.id);
  await takeExam(1, a3.id, e1.id, { daysAgo: 0 }); // hs02 làm 2 lần (bảng điểm lấy điểm cao nhất)
  // a4: đã đóng, 4 học sinh làm trước giờ đóng, các bạn còn lại "quá hạn"
  for (let i = 0; i < 4; i++) await takeExam(i, a4.id, e1.id, { daysAgo: 4 });
  await db.assignment.update({ where: { id: a4.id }, data: { closeAt: new Date(Date.now() - 2 * 86400_000) } });

  // Kho đề luyện tập (cleanup() ở đầu đã xóa cùng dữ liệu @demo.local nên phải nạp lại).
  const practice = await seedPractice(DEMO_PASSWORD, { force });

  // Bảng xếp hạng: hs01..hs06 làm sẵn một đề luyện tập để bảng có nội dung khi demo.
  const LB_TOPIC = "Ứng dụng đạo hàm và khảo sát hàm số";
  const lbAssignment = await db.assignment.findFirstOrThrow({ where: { isPublic: true, exam: { topic: LB_TOPIC, owner: { email: PRACTICE_OWNER_EMAIL } } }, select: { id: true, examId: true } });
  for (let i = 0; i < 6; i++) await takeExam(i, lbAssignment.id, lbAssignment.examId);

  // Luyện từng câu: hs01 (đã nộp đề trên) luyện sẵn 10 câu đầu, đúng 8 câu, để thẻ đề có tiến độ khi demo.
  const learnQs = await db.examQuestion.findMany({
    where: { examId: lbAssignment.examId },
    orderBy: { position: "asc" },
    take: 10,
    select: { question: { select: { id: true, options: { select: { id: true, isCorrect: true } } } } },
  });
  for (const [k, { question }] of learnQs.entries()) {
    const pick = question.options.find((o) => (k < 8 ? o.isCorrect : !o.isCorrect))!;
    const r = await answerPracticeQuestion(students[0].id, lbAssignment.id, question.id, pick.id);
    if (!r.ok) throw new Error(`Luyện từng câu demo: ${r.message}`);
  }
  // Đề thử THUK33 tắt bảng xếp hạng để demo nút bật/tắt của giáo viên.
  await db.assignment.update({ where: { id: a2.id }, data: { showLeaderboard: false } });

  console.log("\n=== DỮ LIỆU DEMO ĐÃ SẴN SÀNG ===");
  console.log(`Mật khẩu của mọi tài khoản demo: ${DEMO_PASSWORD}`);
  console.log(`Giáo viên : gv.hoa${DOMAIN}  (có lớp, câu hỏi, đề, bài giao, kết quả)`);
  console.log(`            gv.nam${DOMAIN}  (giáo viên khác, để thấy dữ liệu tách biệt)`);
  console.log(`Học sinh  : hs01${DOMAIN} ... hs12${DOMAIN}`);
  console.log("            hs01 giỏi, hs08 yếu; hs09 đang làm dở; hs10 chưa làm; hs11 chờ duyệt vào lớp; hs12 ngoài lớp");
  console.log("Mã lớp    : MATH22 (duyệt tay)");
  console.log("Mã bài    : BAKT22 (kiểm tra 15 phút, hiện đáp án ngay) | THUK33 (đề thử 90 phút, hiện đáp án sau khi đóng)");
  console.log("            ETAP44 (mở cho mọi người, không hiện đáp án) | KTCU55 (đã đóng)");
  console.log(`Luyện câu : hs01 đã luyện 10/40 câu (đúng 8) của đề trên, vào Luyện tập → "Luyện tiếp"`);
  console.log(`Xếp hạng  : hs01..hs06 đã làm đề luyện tập Toán "${LB_TOPIC}" (vào kết quả để thấy bảng); THUK33 đang ẩn bảng xếp hạng`);
  console.log(`Kho đề    : ${practice.exams} đề luyện tập, ${practice.questions} câu (chủ sở hữu ${PRACTICE_OWNER_EMAIL}), học sinh vào mục "Luyện tập"`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => db.$disconnect());
