/**
 * Kiểm thử tích hợp trên CƠ SỞ DỮ LIỆU THẬT (MySQL): chạy các hàm lõi của hệ thống với dữ liệu thật,
 * gồm các tình huống khó mà test đơn vị không bắt được: chạy song song, hết giờ, khóa dòng, rò rỉ đáp án, quyền truy cập chéo.
 *
 * Chạy:  npm run test:integration
 *
 * AN TOÀN:
 *  - Cần MySQL đang chạy và file .env hợp lệ. Dữ liệu được ghi vào CSDL trong .env.
 *  - Chỉ tạo và chỉ xóa dữ liệu thuộc tài khoản email đuôi @itest.local (chạy lại nhiều lần được); không đụng bảng môn học.
 *  - Từ chối chạy khi NODE_ENV=production.
 */
import "dotenv/config";
import { hashSync } from "bcryptjs";
import { db } from "../src/lib/db";
import { finalizeAttempt, getAttemptResult, loadAttemptView, recordTabLeave, saveAnswer, startAttempt, submitAttempt } from "../src/lib/attempts";
import { getAssignmentResults, getClassResults } from "../src/lib/gradebook";
import { gradeAttempt } from "../src/lib/grading";
import { getAttemptReview, getReviewAccess } from "../src/lib/results";
import { getLeaderboardForStudent, getLeaderboardForTeacher } from "../src/lib/leaderboard-queries";
import { answerPracticeQuestion, getLearnSession, resetLearnProgress } from "../src/lib/learn";
import { getPracticeCatalog } from "../src/lib/practice";
import { readFileSync } from "node:fs";
import { consumeResetToken, issueResetToken } from "../src/lib/password-reset-db";
import { deleteAssignmentIfEmpty, updateAssignmentWindow } from "../src/lib/assignments";
import { getTeacherAttemptDetail } from "../src/lib/attempt-detail";
import { clearUserAvatar, setUserAvatar } from "../src/lib/avatar";
import { avatarFileFromUrl } from "../src/lib/avatar-rules";
import { readAvatarFile } from "../src/lib/storage";
import { readImage } from "../src/lib/storage";
import { existsSync } from "node:fs";
import path from "node:path";
import { extendAttemptDeadline, listGrants, setStudentGrant, voidAttempt } from "../src/lib/attempt-admin";
import { hashResetToken, isSessionRevoked } from "../src/lib/password-reset";
import { readDocxParagraphs } from "../src/lib/doc-import/docx-reader";
import { buildDocPreview, confirmDocImport } from "../src/lib/doc-import/import-service";
import type { ConfirmItem } from "../src/lib/doc-import/to-rows";
import type { DocParagraph } from "../src/lib/doc-import/types";

if (process.env.NODE_ENV === "production") {
  console.error("Từ chối chạy: kiểm thử tích hợp không được chạy khi NODE_ENV=production.");
  process.exit(1);
}

const DOMAIN = "@itest.local";
let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) pass++;
  else {
    fail++;
    console.log("  ✗ HỎNG:", name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : "");
  }
};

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

const SECRETS = ["isCorrect", "SECRET-EXPL", "7.77", "7,77", "correctText", "explanation"];

async function main() {
  await cleanup();
  const h = hashSync("x", 4);
  const mk = (email: string, role: "TEACHER" | "STUDENT") => db.user.create({ data: { email: email + DOMAIN, name: email, role, passwordHash: h } });
  const t1 = await mk("t1", "TEACHER");
  const t2 = await mk("t2", "TEACHER");
  const [s1, s2, s3, s4, s5, s6] = await Promise.all(["s1", "s2", "s3", "s4", "s5", "s6"].map((n) => mk(n, "STUDENT")));
  const toan = await db.subject.findUniqueOrThrow({ where: { name: "Toán" } });

  const opts = (id: string, correct: string) => ({ create: ["A", "B", "C", "D"].map((l) => ({ label: l, content: `${l}-${id}`, isCorrect: l === correct })) });
  const mkQ = (data: object) =>
    db.question.create({ data: { authorId: t1.id, subjectId: toan.id, level: "THONG_HIEU", content: "Nội dung câu hỏi", explanation: "SECRET-EXPL", ...data } as never, include: { options: true } });
  const q1 = await mkQ({ type: "SINGLE_CHOICE", options: opts("1", "B") });
  const q2 = await mkQ({ type: "TRUE_FALSE", options: { create: ["a", "b", "c", "d"].map((l, i) => ({ label: l, content: `y${l}`, isCorrect: i % 2 === 0 })) } });
  const q3 = await mkQ({ type: "SHORT_ANSWER", correctText: "7.77" });
  const q4 = await mkQ({ type: "SINGLE_CHOICE", options: opts("4", "C") });
  const qOther = await mkQ({ type: "SINGLE_CHOICE", options: opts("x", "A") });
  const exam = await db.exam.create({
    data: { ownerId: t1.id, subjectId: toan.id, title: "Đề kiểm thử", questions: { create: [q1, q2, q3, q4].map((q, i) => ({ questionId: q.id, position: i + 1, points: 2.5 })) } },
  });
  const cls = await db.class.create({ data: { teacherId: t1.id, name: "L", joinCode: "ZZZZZ2" } });
  await db.classMember.createMany({
    data: [
      { classId: cls.id, studentId: s1.id, status: "APPROVED" },
      { classId: cls.id, studentId: s2.id, status: "PENDING" },
      { classId: cls.id, studentId: s5.id, status: "APPROVED" },
    ],
  });
  const mkA = (code: string, extra: object = {}) => db.assignment.create({ data: { examId: exam.id, code, durationMin: 45, maxAttempts: 2, ...extra } });
  const A1 = await mkA("IIIIA1".replace(/I/g, "H"));
  const A2 = await mkA("HHHHA2", { classId: cls.id });
  const A3 = await mkA("HHHHA3");
  const A5 = await mkA("HHHHA5", { maxAttempts: 1 });
  const idOf = (q: { options: { id: string; label: string }[] }, l: string) => q.options.find((o) => o.label === l)!.id;

  console.log("== 1. Bắt đầu, làm tiếp, hạn nộp");
  const r1 = await startAttempt(s1.id, A1.id);
  check("bắt đầu lần 1", r1.ok && !r1.resumed);
  const r1b = await startAttempt(s1.id, A1.id);
  check("bấm lại thì làm tiếp cùng lượt", r1b.ok && r1b.resumed && r1.ok && r1b.attemptId === r1.attemptId);
  const att = r1.ok ? r1.attemptId : "";
  const row = await db.attempt.findUniqueOrThrow({ where: { id: att } });
  check("hạn nộp = bắt đầu + 45 phút", row.deadlineAt.getTime() - row.startedAt.getTime() === 45 * 60_000);
  check("attemptNo = 1 và có thứ tự câu", row.attemptNo === 1 && Array.isArray(row.questionOrder) && (row.questionOrder as string[]).length === 4);

  console.log("== 2. Lưu đáp án và các kiểu tấn công");
  check("lưu chọn 1 đúng", (await saveAnswer(s1.id, att, q1.id, idOf(q1, "B"))).ok);
  check("lưu Đúng/Sai dở dang", (await saveAnswer(s1.id, att, q2.id, { [idOf(q2, "a")]: true, [idOf(q2, "b")]: false, [idOf(q2, "c")]: true })).ok);
  check("lưu trả lời ngắn", (await saveAnswer(s1.id, att, q3.id, "7,77")).ok);
  const bad1 = await saveAnswer(s1.id, att, q1.id, idOf(q4, "C"));
  check("id đáp án của câu khác bị từ chối", !bad1.ok && bad1.reason === "INVALID", bad1);
  const bad2 = await saveAnswer(s1.id, att, qOther.id, idOf(qOther, "A"));
  check("câu không thuộc đề bị từ chối", !bad2.ok && bad2.reason === "INVALID", bad2);
  const bad3 = await saveAnswer(s1.id, att, q2.id, { hack: true });
  check("khóa Đúng/Sai lạ bị từ chối", !bad3.ok && bad3.reason === "INVALID", bad3);
  const bad4 = await saveAnswer(s2.id, att, q1.id, idOf(q1, "A"));
  check("học sinh khác không lưu được vào lượt của người ta", !bad4.ok && bad4.reason === "NOT_FOUND", bad4);
  check("đáp án bị từ chối không làm đổi dữ liệu đã lưu", (await db.answer.findUniqueOrThrow({ where: { attemptId_questionId: { attemptId: att, questionId: q1.id } } })).selected === idOf(q1, "B"));

  console.log("== 3. Dữ liệu gửi học sinh khi đang làm không lộ đáp án");
  const v = await loadAttemptView(s1.id, att);
  check("tải được lượt đang làm", v.kind === "in-progress");
  if (v.kind === "in-progress") {
    const json = JSON.stringify(v.view);
    // Ở lượt này học sinh tự gõ "7,77" (chính là đáp án đúng) nên chuỗi số đó hợp lệ xuất hiện trong đáp án CỦA HỌC SINH.
    // Chỉ quét các dấu hiệu chắc chắn đến từ dữ liệu đáp án đúng.
    for (const bad of ["isCorrect", "correctText", "explanation", "SECRET-EXPL"]) check(`dữ liệu làm bài không chứa "${bad}"`, !json.includes(bad));
  }
  check("học sinh khác không xem được lượt này", (await loadAttemptView(s2.id, att)).kind === "not-found");
  await recordTabLeave(s1.id, att);
  await recordTabLeave(s2.id, att);
  check("đếm rời tab đúng chủ", (await db.attempt.findUniqueOrThrow({ where: { id: att } })).tabLeaveCount === 1);

  console.log("== 4. Nộp và chấm");
  check("nộp thành công", (await submitAttempt(s1.id, att)).ok);
  const done = await db.attempt.findUniqueOrThrow({ where: { id: att }, include: { answers: true } });
  check("điểm = 6,25 (2,5 + 1,25 + 2,5 + 0)", done.score === 6.25, done.score);
  check("mỗi câu có đúng một bản ghi Answer", done.answers.length === 4);
  const t0 = done.submittedAt!.getTime();
  await submitAttempt(s1.id, att);
  await finalizeAttempt(att);
  const again = await db.attempt.findUniqueOrThrow({ where: { id: att } });
  check("nộp lần hai không chấm lại, không đổi giờ nộp", again.score === 6.25 && again.submittedAt!.getTime() === t0);
  const late = await saveAnswer(s1.id, att, q1.id, idOf(q1, "A"));
  check("lưu sau khi nộp bị từ chối", !late.ok && late.reason === "SUBMITTED", late);
  check("nộp lượt của người khác không được", !(await submitAttempt(s2.id, att)).ok);
  const res = await getAttemptResult(s1.id, att);
  check("kết quả tổng quát đúng", !!res && res.score === 6.25 && res.correctCount === 2 && res.totalQuestions === 4, res);
  check("người khác không xem được kết quả", (await getAttemptResult(s2.id, att)) === null);

  console.log("== 5. Số lần làm tối đa");
  const second = await startAttempt(s1.id, A1.id);
  check("lần 2 được phép", second.ok && !second.resumed);
  if (second.ok) await submitAttempt(s1.id, second.attemptId);
  const third = await startAttempt(s1.id, A1.id);
  check("lần 3 bị từ chối", !third.ok && third.reason === "NO_ATTEMPTS_LEFT", third);

  console.log("== 6. Hết giờ (giả lập thời gian)");
  const T0 = new Date();
  const e1 = await startAttempt(s3.id, A1.id, T0);
  const eAtt = e1.ok ? e1.attemptId : "";
  await saveAnswer(s3.id, eAtt, q1.id, idOf(q1, "B"), T0);
  const dl = new Date(T0.getTime() + 45 * 60_000);
  check("lưu trong dung sai 5s sau hạn vẫn nhận", (await saveAnswer(s3.id, eAtt, q3.id, "7.77", new Date(dl.getTime() + 3000))).ok);
  const tooLate = await saveAnswer(s3.id, eAtt, q4.id, idOf(q4, "C"), new Date(dl.getTime() + 6000));
  check("lưu quá dung sai bị từ chối và bài tự được chốt", !tooLate.ok && tooLate.reason === "EXPIRED", tooLate);
  const ex = await db.attempt.findUniqueOrThrow({ where: { id: eAtt } });
  check("giờ nộp = đúng hạn, điểm tính theo đáp án đã lưu kịp (5)", ex.status === "SUBMITTED" && ex.submittedAt!.getTime() === dl.getTime() && ex.score === 5, [ex.status, ex.score]);
  const e2 = await startAttempt(s4.id, A1.id, T0);
  const e2Att = e2.ok ? e2.attemptId : "";
  await saveAnswer(s4.id, e2Att, q1.id, idOf(q1, "B"), T0);
  const later = await startAttempt(s4.id, A1.id, new Date(T0.getTime() + 50 * 60_000));
  check("bấm bắt đầu khi lượt cũ quá hạn: chốt lượt cũ và mở lượt mới", later.ok && !later.resumed && later.attemptId !== e2Att, later);
  check("lượt cũ đã nộp với 2,5 điểm", (await db.attempt.findUniqueOrThrow({ where: { id: e2Att } })).score === 2.5);
  // Mở trang khác (bắt đầu bài, trang lớp) trong 5 giây du di sau hạn KHÔNG được chốt sớm lượt đang làm,
  // nếu không thì đáp án đang gửi ở giây cuối bị từ chối.
  const A7 = await mkA("HHHHA7");
  const g1 = await startAttempt(s4.id, A7.id, T0);
  const gAtt = g1.ok ? g1.attemptId : "";
  const gDl = new Date(T0.getTime() + 45 * 60_000);
  await startAttempt(s4.id, A7.id, new Date(gDl.getTime() + 2000));
  // Trong dung sai thì cũng KHÔNG mở lượt mới chồng lên (nếu không sẽ có hai lượt dở cùng lúc).
  const gAgain = await startAttempt(s4.id, A7.id, new Date(gDl.getTime() + 2000));
  check("trong dung sai: không mở lượt mới chồng lên lượt cũ", !gAgain.ok && gAgain.reason === "PREVIOUS_ENDING", gAgain);
  check("trong dung sai: vẫn chỉ có 1 lượt của bài này", (await db.attempt.count({ where: { assignmentId: A7.id, studentId: s4.id } })) === 1);
  check("trong dung sai: bấm bắt đầu không chốt sớm lượt cũ", (await db.attempt.findUniqueOrThrow({ where: { id: gAtt } })).status === "IN_PROGRESS");
  check("trong dung sai: đáp án giây cuối vẫn lưu được", (await saveAnswer(s4.id, gAtt, q1.id, idOf(q1, "B"), new Date(gDl.getTime() + 3000))).ok);
  const A6 = await mkA("HHHHA6", { closeAt: new Date(Date.now() + 10 * 60_000) });
  const c1 = await startAttempt(s5.id, A6.id);
  const crow = c1.ok ? await db.attempt.findUniqueOrThrow({ where: { id: c1.attemptId } }) : null;
  check("hạn nộp bị giờ đóng chặn (10 phút, không phải 45)", !!crow && crow.deadlineAt.getTime() === A6.closeAt!.getTime());

  console.log("== 7. Bài giao cho lớp, đóng thủ công");
  check("thành viên đã duyệt được làm", (await startAttempt(s1.id, A2.id)).ok);
  const k2 = await startAttempt(s2.id, A2.id);
  check("đang chờ duyệt bị từ chối", !k2.ok && k2.reason === "PENDING_MEMBER", k2);
  // Giáo viên xóa học sinh khỏi lớp giữa lúc đang làm: lần lưu kế tiếp chốt bài và báo "đã nộp", không cho làm tiếp.
  const sx = await mk("sx", "STUDENT");
  await db.classMember.create({ data: { classId: cls.id, studentId: sx.id, status: "APPROVED" } });
  const xr = await startAttempt(sx.id, A2.id);
  const xAtt = xr.ok ? xr.attemptId : "";
  check("thành viên đang làm lưu được", (await saveAnswer(sx.id, xAtt, q1.id, idOf(q1, "B"))).ok);
  await db.classMember.delete({ where: { classId_studentId: { classId: cls.id, studentId: sx.id } } });
  const xSave = await saveAnswer(sx.id, xAtt, q3.id, "7.77");
  check("bị xóa khỏi lớp giữa chừng: lần lưu sau bị từ chối (báo đã nộp)", !xSave.ok && xSave.reason === "SUBMITTED", xSave);
  const xRow = await db.attempt.findUniqueOrThrow({ where: { id: xAtt } });
  check("bài được chốt với phần đã lưu (câu 1 đúng = 2,5 điểm)", xRow.status === "SUBMITTED" && xRow.score === 2.5, [xRow.status, xRow.score]);
  const k3 = await startAttempt(s3.id, A2.id);
  check("người ngoài lớp bị từ chối", !k3.ok && k3.reason === "NOT_MEMBER", k3);
  const p1 = await startAttempt(s6.id, A3.id);
  await db.assignment.update({ where: { id: A3.id }, data: { isActive: false } });
  const p1b = await startAttempt(s6.id, A3.id);
  check("đóng thủ công không cắt ngang lượt đang làm", p1.ok && p1b.ok && p1b.resumed);
  const p2 = await startAttempt(s5.id, A3.id);
  check("đóng thủ công chặn lượt mới", !p2.ok && p2.reason === "NOT_OPEN", p2);

  console.log("== 8. Chạy song song");
  const par = await Promise.all(Array.from({ length: 8 }, () => startAttempt(s5.id, A5.id)));
  check("bấm Bắt đầu 8 lần cùng lúc chỉ tạo đúng 1 lượt", (await db.attempt.count({ where: { assignmentId: A5.id, studentId: s5.id } })) === 1);
  check("mọi yêu cầu trả về cùng một lượt", par.every((r) => r.ok) && new Set(par.map((r) => (r.ok ? r.attemptId : ""))).size === 1);
  const sv = await startAttempt(s6.id, A5.id);
  const svAtt = sv.ok ? sv.attemptId : "";
  const tasks: Promise<unknown>[] = [];
  for (let i = 0; i < 12; i++) tasks.push(saveAnswer(s6.id, svAtt, q1.id, idOf(q1, i % 2 ? "A" : "B")));
  tasks.push(submitAttempt(s6.id, svAtt));
  for (let i = 0; i < 12; i++) tasks.push(saveAnswer(s6.id, svAtt, q3.id, String(i)));
  await Promise.all(tasks);
  const fin = await db.attempt.findUniqueOrThrow({ where: { id: svAtt }, include: { answers: true } });
  const exQs = await db.examQuestion.findMany({
    where: { examId: exam.id },
    select: { points: true, question: { select: { id: true, type: true, correctText: true, options: { select: { id: true, isCorrect: true } } } } },
  });
  const regrade = gradeAttempt(
    exQs.map((e) => ({ id: e.question.id, type: e.question.type, points: e.points, correctText: e.question.correctText, options: e.question.options })),
    Object.fromEntries(fin.answers.map((a) => [a.questionId, { selected: a.selected, textAnswer: a.textAnswer }])),
  );
  check("lưu chen vào lúc nộp: điểm đã chấm khớp đúng đáp án đang lưu", fin.status === "SUBMITTED" && fin.score === regrade.score10, [fin.score, regrade.score10]);

  console.log("== 9. Xem lại đáp án theo chế độ (không lộ khi chưa được phép)");
  const aSub = await mkA("HHHHB1", { showAnswers: "AFTER_SUBMIT", shuffleOptions: true, maxAttempts: 1 });
  const aSub2 = await mkA("HHHHB4", { showAnswers: "AFTER_SUBMIT", maxAttempts: 2 });
  const aClose = await mkA("HHHHB2", { showAnswers: "AFTER_CLOSE" });
  const aNever = await mkA("HHHHB3", { showAnswers: "NEVER" });
  const doAttempt = async (studentId: string, assignmentId: string) => {
    const r = await startAttempt(studentId, assignmentId);
    if (!r.ok) throw new Error(r.message);
    await saveAnswer(studentId, r.attemptId, q1.id, idOf(q1, "B"));
    await saveAnswer(studentId, r.attemptId, q2.id, { [idOf(q2, "a")]: true, [idOf(q2, "b")]: false, [idOf(q2, "c")]: true, [idOf(q2, "d")]: true });
    await saveAnswer(studentId, r.attemptId, q3.id, "5");
    return r.attemptId;
  };
  const midAtt = await doAttempt(s3.id, aSub.id);
  check("lượt chưa nộp: 'in-progress', không có quyền xem lại", (await getAttemptReview(s3.id, midAtt)).kind === "in-progress" && (await getReviewAccess(s3.id, midAtt)) === null);
  await submitAttempt(s3.id, midAtt);
  const rv = await getAttemptReview(s3.id, midAtt);
  check("AFTER_SUBMIT, hết lượt: hiện ngay", rv.kind === "ready");
  if (rv.kind === "ready") {
    check("xem lại đúng: câu 1 đúng, câu 2 một phần 1/2, câu 3 sai có đáp án đúng", rv.items[0]?.outcome === "CORRECT" || rv.items.some((i) => i.outcome === "PARTIAL") && rv.items.some((i) => i.correctText === "7.77"), rv.items.map((i) => i.outcome));
  }
  // AFTER_SUBMIT mà còn lượt: chưa hiện (nếu không, xem đáp án lượt 1 rồi làm lại lấy 10 điểm).
  const sub2a = await doAttempt(s3.id, aSub2.id);
  await submitAttempt(s3.id, sub2a);
  const rSub2 = await getAttemptReview(s3.id, sub2a);
  check("AFTER_SUBMIT còn lượt: ẩn", rSub2.kind === "hidden" && rSub2.visibility.kind === "after_last_attempt");
  for (const bad of SECRETS) check(`AFTER_SUBMIT còn lượt không chứa "${bad}"`, !JSON.stringify(rSub2).includes(bad));
  const sub2b = await doAttempt(s3.id, aSub2.id);
  await submitAttempt(s3.id, sub2b);
  check("AFTER_SUBMIT dùng hết lượt: hiện cho cả hai lượt", (await getAttemptReview(s3.id, sub2a)).kind === "ready" && (await getAttemptReview(s3.id, sub2b)).kind === "ready");

  const closeAtt = await doAttempt(s3.id, aClose.id);
  await submitAttempt(s3.id, closeAtt);
  const rClose = await getAttemptReview(s3.id, closeAtt);
  check("AFTER_CLOSE khi còn mở: ẩn", rClose.kind === "hidden");
  for (const bad of SECRETS) check(`AFTER_CLOSE ẩn không chứa "${bad}"`, !JSON.stringify(rClose).includes(bad));
  const neverAtt = await doAttempt(s3.id, aNever.id);
  await submitAttempt(s3.id, neverAtt);
  await db.assignment.update({ where: { id: aNever.id }, data: { closeAt: new Date(Date.now() - 60_000) } });
  const rNever = await getAttemptReview(s3.id, neverAtt);
  check("NEVER vẫn ẩn dù bài đã đóng", rNever.kind === "hidden");
  for (const bad of SECRETS) check(`NEVER không chứa "${bad}"`, !JSON.stringify(rNever).includes(bad));
  await db.assignment.update({ where: { id: aClose.id }, data: { closeAt: new Date(Date.now() - 60_000) } });
  check("AFTER_CLOSE: mở khi quá giờ đóng", (await getAttemptReview(s3.id, closeAtt)).kind === "ready");
  await db.assignment.update({ where: { id: aClose.id }, data: { closeAt: null, isActive: false } });
  // Tạm đóng KHÔNG tính là đóng: bạn khác có thể đang làm dở và giáo viên có thể mở lại.
  const rPaused = await getAttemptReview(s3.id, closeAtt);
  check("AFTER_CLOSE: tạm đóng vẫn ẩn đáp án", rPaused.kind === "hidden");
  for (const bad of SECRETS) check(`AFTER_CLOSE tạm đóng không chứa "${bad}"`, !JSON.stringify(rPaused).includes(bad));
  // Tạm đóng rồi quá giờ đóng: đã đóng hẳn, không kẹt ở "tạm đóng" mãi.
  await db.assignment.update({ where: { id: aClose.id }, data: { closeAt: new Date(Date.now() - 60_000) } });
  check("AFTER_CLOSE: tạm đóng mà đã quá giờ đóng thì mở đáp án", (await getAttemptReview(s3.id, closeAtt)).kind === "ready");
  check("học sinh khác không xem được review của người khác", (await getAttemptReview(s2.id, midAtt)).kind === "not-found");

  console.log("== 10. Bảng điểm và thống kê của giáo viên");
  const results = await getAssignmentResults(t1.id, A1.id);
  check("giáo viên chủ đề xem được bảng điểm", results !== null);
  if (results) {
    const byId = new Map(results.rows.map((r) => [r.student.id, r]));
    check("điểm đại diện của s1 là điểm cao nhất (6,25)", byId.get(s1.id)?.best === 6.25, byId.get(s1.id)?.best);
    check("s1 có 2 lượt, s3 điểm 5", byId.get(s1.id)?.attempts.length === 2 && byId.get(s3.id)?.best === 5);
    check("tổng hợp tính trên điểm cao nhất mỗi học sinh", results.summary.count >= 3 && results.summary.max === 6.25);
    check("tổng số cột phân bố bằng số học sinh có điểm", results.histogram.reduce((s, b) => s + b.count, 0) === results.summary.count);
    check("thống kê câu: tổng 4 loại bằng số lượt đã nộp", results.questions.every((q) => q.stat.correct + q.stat.partial + q.stat.wrong + q.stat.unanswered === results.counts.submittedAttempts));
  }
  check("giáo viên khác nhận null (không xem được)", (await getAssignmentResults(t2.id, A1.id)) === null);
  const cr = await getClassResults(t1.id, cls.id);
  check("bảng điểm lớp: chỉ thành viên đã duyệt, bài chưa làm là null", !!cr && cr.book.rows.length === 2 && cr.book.rows.some((r) => r.cells.includes(null)));
  check("giáo viên khác không xem được bảng điểm lớp", (await getClassResults(t2.id, cls.id)) === null);

  console.log("== 11. Bảng xếp hạng (chỉ người đã nộp mới thấy, giáo viên tắt được)");
  const s6Start = await startAttempt(s6.id, A1.id); // s6 chỉ có lượt đang làm, chưa nộp
  check("s6 bắt đầu được bài A1", s6Start.ok);
  check("học sinh chỉ có lượt đang làm KHÔNG thấy bảng xếp hạng", (await getLeaderboardForStudent(s6.id, A1.id)) === null);
  check("học sinh chưa làm bài KHÔNG thấy bảng xếp hạng", (await getLeaderboardForStudent(s5.id, A1.id)) === null);
  const lb = await getLeaderboardForStudent(s1.id, A1.id);
  check("học sinh đã nộp thấy bảng, có hạng của mình", !!lb && lb.me?.studentId === s1.id && lb.total >= 2, lb);
  check("bảng xếp hạng không chứa email", !!lb && !JSON.stringify(lb).includes(DOMAIN));
  check("người đang làm dở không có trong bảng", !!lb && !lb.top.some((e) => e.studentId === s6.id));
  await db.assignment.update({ where: { id: A1.id }, data: { showLeaderboard: false } });
  check("giáo viên tắt thì học sinh đã nộp cũng không thấy", (await getLeaderboardForStudent(s1.id, A1.id)) === null);
  const tlb = await getLeaderboardForTeacher(t1.id, A1.id);
  check("giáo viên chủ bài vẫn xem được, biết là đang ẩn", !!tlb && tlb.visible === false && tlb.board.total >= 2);
  check("giáo viên khác không xem được bảng xếp hạng", (await getLeaderboardForTeacher(t2.id, A1.id)) === null);
  await db.assignment.update({ where: { id: A1.id }, data: { showLeaderboard: true } });
  check("bật lại thì học sinh thấy lại", (await getLeaderboardForStudent(s1.id, A1.id)) !== null);
  // Đề luyện tập công khai: chỉ tính lần làm ĐẦU (xem đáp án rồi làm lại không được leo hạng). s1 đã làm A1 hai lần.
  const s1Tries = await db.attempt.findMany({ where: { assignmentId: A1.id, studentId: s1.id, status: "SUBMITTED" }, orderBy: { attemptNo: "asc" }, select: { score: true } });
  check("s1 có 2 lượt A1 với điểm khác nhau (điều kiện để kiểm tra)", s1Tries.length === 2 && s1Tries[0].score !== s1Tries[1].score, s1Tries);
  await db.assignment.update({ where: { id: A1.id }, data: { isPublic: true } });
  const pub = await getLeaderboardForStudent(s1.id, A1.id);
  check("đề công khai xếp theo lần làm đầu", pub?.mode === "first" && pub.me?.score === s1Tries[0].score, { me: pub?.me, first: s1Tries[0] });
  await db.assignment.update({ where: { id: A1.id }, data: { isPublic: false } });
  const priv = await getLeaderboardForStudent(s1.id, A1.id);
  check("bài giao thường xếp theo lượt điểm cao nhất", priv?.mode === "best" && priv.me?.score === Math.max(...s1Tries.map((t) => t.score ?? 0)));

  console.log("== 12. Luyện từng câu (chỉ sau khi nộp 1 lần, không lộ đáp án câu chưa làm, chốt câu trả lời đầu)");
  await db.assignment.update({ where: { id: A1.id }, data: { isPublic: true } });
  check("s6 chưa có lượt nộp nào ở A1 (điều kiện để kiểm tra)", (await db.attempt.count({ where: { assignmentId: A1.id, studentId: s6.id, status: "SUBMITTED" } })) === 0);
  const sess6 = await getLearnSession(s6.id, A1.id);
  check("chưa nộp bài thì chưa được luyện từng câu", sess6.kind === "denied" && sess6.reason === "need_attempt", sess6);
  check("chưa nộp bài thì không trả lời được", !(await answerPracticeQuestion(s6.id, A1.id, q1.id, idOf(q1, "B"))).ok);

  const sess1 = await getLearnSession(s1.id, A1.id);
  check("đã nộp thì vào được phiên luyện", sess1.kind === "ok" && sess1.questions.length === 4, sess1.kind);
  if (sess1.kind === "ok") {
    check("phiên mới: mọi câu chưa có kết quả", sess1.questions.every((q) => q.result === null));
    for (const bad of ["isCorrect", "SECRET-EXPL", "7.77"]) check(`phiên mới không chứa "${bad}"`, !JSON.stringify(sess1).includes(bad));
  }
  const attemptsBefore = await db.attempt.count({ where: { assignmentId: A1.id, studentId: s1.id } });
  const boardBefore = JSON.stringify(await getLeaderboardForStudent(s1.id, A1.id));

  const ans1 = await answerPracticeQuestion(s1.id, A1.id, q1.id, idOf(q1, "B"));
  check("trả lời đúng câu 1: đúng, đáp án đúng chỉ là B, có lời giải", ans1.ok && ans1.result.isCorrect && ans1.result.correctOptionIds.length === 1 && ans1.result.correctOptionIds[0] === idOf(q1, "B") && !!ans1.result.explanationHtml, ans1);
  const sess1b = await getLearnSession(s1.id, A1.id);
  if (sess1b.kind === "ok") {
    check("sau khi trả lời: chỉ câu 1 có kết quả", sess1b.questions.filter((q) => q.result !== null).map((q) => q.id).join() === q1.id);
    check("sau khi trả lời: đáp án trả lời ngắn (câu chưa làm) vẫn không lộ", !JSON.stringify(sess1b).includes("7.77"));
    check("bắt đầu ở câu chưa làm đầu tiên", sess1b.startIndex === 1, sess1b.startIndex);
  }
  const learnAgain = await answerPracticeQuestion(s1.id, A1.id, q1.id, idOf(q1, "A"));
  check("trả lời lại câu đã làm: giữ kết quả lần đầu", learnAgain.ok && learnAgain.result.isCorrect === true);
  check("mỗi câu chỉ một dòng", (await db.practiceAnswer.count({ where: { studentId: s1.id, assignmentId: A1.id, questionId: q1.id } })) === 1);

  const [lp1, lp2] = await Promise.all([
    answerPracticeQuestion(s1.id, A1.id, q4.id, idOf(q4, "C")),
    answerPracticeQuestion(s1.id, A1.id, q4.id, idOf(q4, "A")),
  ]);
  check("hai tab cùng trả lời: một dòng, hai kết quả giống nhau", lp1.ok && lp2.ok && lp1.result.isCorrect === lp2.result.isCorrect && (await db.practiceAnswer.count({ where: { studentId: s1.id, questionId: q4.id } })) === 1, { lp1, lp2 });
  for (const empty of ["", null]) {
    check(`câu trả lời rỗng (${JSON.stringify(empty)}) bị từ chối`, !(await answerPracticeQuestion(s1.id, A1.id, q3.id, empty)).ok);
  }
  check("câu trả lời rỗng không tạo dòng", (await db.practiceAnswer.count({ where: { studentId: s1.id, questionId: q3.id } })) === 0);
  check("câu không thuộc đề bị từ chối", !(await answerPracticeQuestion(s1.id, A1.id, qOther.id, idOf(qOther, "A"))).ok);

  check("luyện từng câu không tạo lượt làm", (await db.attempt.count({ where: { assignmentId: A1.id, studentId: s1.id } })) === attemptsBefore);
  check("luyện từng câu không đổi bảng xếp hạng", JSON.stringify(await getLeaderboardForStudent(s1.id, A1.id)) === boardBefore);

  const sess3 = await getLearnSession(s3.id, A1.id);
  check("học sinh khác không thấy kết quả luyện của s1", sess3.kind === "ok" && sess3.questions.every((q) => q.result === null), sess3.kind);
  await resetLearnProgress(s3.id, A1.id);
  check("luyện lại của s3 không xóa tiến độ của s1", (await db.practiceAnswer.count({ where: { studentId: s1.id, assignmentId: A1.id } })) === 2);
  await resetLearnProgress(s1.id, A1.id);
  check("luyện lại từ đầu xóa tiến độ của chính mình", (await db.practiceAnswer.count({ where: { studentId: s1.id, assignmentId: A1.id } })) === 0);

  await db.assignment.update({ where: { id: A1.id }, data: { showAnswers: "NEVER" } });
  const hidden = await getLearnSession(s1.id, A1.id);
  check("đề không cho hiện đáp án thì không luyện từng câu (qua answer-visibility)", hidden.kind === "denied" && hidden.reason === "answers_hidden", hidden);
  check("đề không cho hiện đáp án thì không trả lời được", !(await answerPracticeQuestion(s1.id, A1.id, q1.id, idOf(q1, "B"))).ok);
  await db.assignment.update({ where: { id: A1.id }, data: { showAnswers: "AFTER_SUBMIT" } });

  // Thẻ đề trong kho luyện tập: chỉ đếm câu còn trong đề (bỏ dòng luyện mồ côi).
  check("s1 luyện câu 1 (chuẩn bị)", (await answerPracticeQuestion(s1.id, A1.id, q1.id, idOf(q1, "B"))).ok);
  await db.practiceAnswer.create({ data: { studentId: s1.id, assignmentId: A1.id, questionId: qOther.id, isCorrect: true } }); // câu không thuộc đề
  const cardOf = async (studentId: string) =>
    (await getPracticeCatalog(studentId, toan.id)).topics.flatMap((t) => t.exams).find((e) => e.assignmentId === A1.id);
  const activeCard = await cardOf(s1.id);
  check("thẻ đề không đếm dòng luyện của câu không thuộc đề", activeCard?.learn?.answered === 1 && activeCard.learn.correct === 1, activeCard?.learn);

  await db.assignment.update({ where: { id: A1.id }, data: { isActive: false } });
  const closed = await getLearnSession(s1.id, A1.id);
  check("đề bị tắt thì không luyện được", closed.kind === "denied" && closed.reason === "closed");
  const closedCard = await cardOf(s1.id);
  check("đề tạm đóng vẫn hiện với học sinh đã làm: không luyện được, vẫn giữ tiến độ", closedCard?.isActive === false && closedCard.canLearn === false && closedCard.learn?.answered === 1, closedCard);
  check("đề tạm đóng không hiện với học sinh chưa từng làm hay luyện", (await cardOf(s5.id)) === undefined);
  await resetLearnProgress(s1.id, A1.id);
  await db.assignment.update({ where: { id: A1.id }, data: { isActive: true, isPublic: false } });
  const notPub = await getLearnSession(s1.id, A1.id);
  check("bài giao thường (không công khai) không có chế độ luyện từng câu", notPub.kind === "denied" && notPub.reason === "not_practice");
  check("bài giao không tồn tại", (await getLearnSession(s1.id, "khong-co")).kind === "denied");
  // Đề luyện tập không có câu nào (startAttempt từ chối đề rỗng nên tạo thẳng lượt đã nộp): trang luyện phải báo, không lỗi.
  const emptyExam = await db.exam.create({ data: { ownerId: t1.id, subjectId: toan.id, title: "Đề rỗng" } });
  const AE = await db.assignment.create({ data: { examId: emptyExam.id, code: "HHHHAE", durationMin: 45, maxAttempts: 2, isPublic: true } });
  await db.attempt.create({ data: { assignmentId: AE.id, studentId: s1.id, deadlineAt: new Date(), submittedAt: new Date(), status: "SUBMITTED", score: 0 } });
  const emptySess = await getLearnSession(s1.id, AE.id);
  check("đề không có câu nào: báo, không mở phiên luyện rỗng", emptySess.kind === "denied" && emptySess.reason === "empty", emptySess);

  console.log("== 13. Nhập câu hỏi từ Word (xem trước, xác nhận, dùng lại câu trùng, tạo đề)");
  const docParas = await readDocxParagraphs(new Uint8Array(readFileSync("src/lib/doc-import/__fixtures__/150cauhoiTN.docx")));
  const pv1 = await buildDocPreview(t1.id, toan.id, "150cauhoiTN.docx", docParas);
  check("xem trước đọc đủ 150 câu, chưa câu nào trùng ngân hàng", pv1.questions.length === 150 && pv1.questions.every((q) => !q.flags.includes("duplicate_bank")), pv1.warnings);
  const docItems: ConfirmItem[] = pv1.questions.map((q) => ({ number: q.number, content: q.content, options: q.options!, answer: q.answer! }));
  const countQ = (authorId: string) => db.question.count({ where: { authorId, deletedAt: null } });
  const t1Before = await countQ(t1.id);
  const dr1 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "150cauhoiTN.docx", createExam: true, examTitle: "Đề nhập từ Word", items: docItems });
  check("xác nhận: tạo 150 câu mới và một đề", dr1.ok && dr1.created === 150 && dr1.reused === 0 && dr1.examId !== null, dr1);
  if (dr1.ok && dr1.examId) {
    const deq = await db.examQuestion.findMany({ where: { examId: dr1.examId }, orderBy: { position: "asc" }, include: { question: { include: { options: true } } } });
    const sum = Math.round(deq.reduce((s, x) => s + x.points, 0) * 1000) / 1000;
    check("đề có 150 câu, tổng 10 điểm, đúng thứ tự", deq.length === 150 && sum === 10 && deq[0].question.content === docItems[0].content, { n: deq.length, sum });
    const ans = deq.map((x) => x.question.options.find((o) => o.isCorrect)?.label).join("");
    check("đáp án lưu đúng như xem trước", ans === docItems.map((i) => i.answer).join(""));
    const exam13 = await db.exam.findUnique({ where: { id: dr1.examId } });
    check("đề thuộc giáo viên, đúng môn và tên", exam13?.ownerId === t1.id && exam13.subjectId === toan.id && exam13.title === "Đề nhập từ Word");
  }
  const dr2 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "150cauhoiTN.docx", createExam: false, examTitle: "", items: docItems });
  check("nhập lại cùng file: không tạo câu mới, dùng lại 150 câu", dr2.ok && dr2.created === 0 && dr2.reused === 150 && dr2.examId === null, dr2);
  check("số câu của giáo viên chỉ tăng 150", (await countQ(t1.id)) === t1Before + 150);
  const pv2 = await buildDocPreview(t1.id, toan.id, "150cauhoiTN.docx", docParas);
  check("xem trước lần hai: mọi câu đánh dấu đã có trong ngân hàng", pv2.questions.every((q) => q.flags.includes("duplicate_bank")));
  check("xem trước cho biết đáp án của câu đã có trong ngân hàng", pv2.questions.every((q, i) => q.bankAnswer === docItems[i].answer));
  const flipped = docItems.slice(0, 3).map((it, i) => (i === 1 ? { ...it, answer: (it.answer === "A" ? "B" : "A") as ConfirmItem["answer"] } : it));
  const drFlip = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: true, examTitle: "Đề đổi đáp án", items: flipped });
  check("câu đã có nhưng gửi đáp án khác: từ chối (không lặng lẽ dùng đáp án cũ), không tạo đề", !drFlip.ok && drFlip.errors?.[0]?.number === docItems[1].number && (await db.exam.count({ where: { ownerId: t1.id, title: "Đề đổi đáp án" } })) === 0, drFlip);
  const dr3 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: true, examTitle: "Đề dùng lại", items: docItems.slice(0, 4) });
  if (dr3.ok && dr3.examId) {
    const deq3 = await db.examQuestion.findMany({ where: { examId: dr3.examId }, include: { question: true } });
    check("đề tạo từ câu đã có dùng lại đúng câu của giáo viên", dr3.created === 0 && dr3.reused === 4 && deq3.length === 4 && deq3.every((x) => x.question.authorId === t1.id));
  } else check("đề tạo từ câu đã có", false, dr3);

  const mkPara = (text: string, highlight: string | null = null): DocParagraph => ({ text, runs: [{ text, marks: { bold: false, underline: false, color: null, highlight, shading: null } }], hasMath: false, hasImage: false });
  const twin = [1, 2].flatMap((n) => [mkPara(`Câu ${n} Câu hỏi giống hệt nhau trong file?`), mkPara("A x", "yellow"), mkPara("B y"), mkPara("C z"), mkPara("D t")]);
  const pvTwin = await buildDocPreview(t1.id, toan.id, "twin.docx", twin);
  check("câu trùng trong file: câu sau có cờ duplicate_file, câu đầu không", !pvTwin.questions[0].flags.includes("duplicate_file") && pvTwin.questions[1].flags.includes("duplicate_file"), pvTwin.questions.map((q) => q.flags));

  const t2Before = await countQ(t2.id);
  const dr4 = await confirmDocImport(t2.id, { subjectId: toan.id, fileName: "150cauhoiTN.docx", createExam: false, examTitle: "", items: docItems });
  check("giáo viên khác nhập cùng file: tạo câu của riêng mình", dr4.ok && dr4.created === 150 && dr4.reused === 0 && (await countQ(t2.id)) === t2Before + 150, dr4);

  const t1Mid = await countQ(t1.id);
  const fresh = (n: number): ConfirmItem => ({ number: n, content: `Câu mới hoàn toàn số ${n}?`, options: { A: "1", B: "2", C: "3", D: "4" }, answer: "A" });
  const badItems = [fresh(1), { ...fresh(2), options: { A: "1", B: "", C: "3", D: "4" } }];
  const dr5 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: false, examTitle: "", items: badItems });
  check("có câu sai: không lưu câu nào, báo đúng số câu", !dr5.ok && (dr5.errors ?? []).some((e) => e.number === 2) && (await countQ(t1.id)) === t1Mid, dr5);
  const dr6 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: false, examTitle: "", items: [{ ...fresh(1), answer: "E" as never }] });
  check("đáp án ngoài A–D bị từ chối", !dr6.ok && (await countQ(t1.id)) === t1Mid, dr6);
  const dr7 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: true, examTitle: "x", items: [fresh(3)] });
  check("tên đề quá ngắn bị từ chối, không lưu câu", !dr7.ok && (await countQ(t1.id)) === t1Mid, dr7);
  const dr8 = await confirmDocImport(t1.id, { subjectId: "khong-co-mon", fileName: "x.docx", createExam: false, examTitle: "", items: [fresh(4)] });
  check("môn không tồn tại bị từ chối", !dr8.ok, dr8);
  const drLong = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: false, examTitle: "", items: [fresh(6), { ...fresh(7), number: 42, content: "x".repeat(25_000) }] });
  check("câu vượt giới hạn dữ liệu gửi lên: báo đúng số câu", !drLong.ok && drLong.errors?.[0]?.number === 42 && (await countQ(t1.id)) === t1Mid, drLong);
  const dr9 = await confirmDocImport(t1.id, { subjectId: toan.id, fileName: "x.docx", createExam: false, examTitle: "", items: [fresh(5), { ...fresh(5), number: 9 }] });
  check("gửi lên hai câu trùng hệt (nội dung và phương án): từ chối, báo câu sau", !dr9.ok && dr9.errors?.[0]?.number === 9 && (await countQ(t1.id)) === t1Mid, dr9);
  check("câu 14 và 83 của file mẫu cùng lời dẫn, khác phương án: không bị coi là trùng", pv1.questions[82].flags.length === 0 && pv1.questions[82].answer === "C");

  // ===== Theo dõi khi đang thi và xem bài làm từng em =====
  console.log("Theo dõi và xem bài từng em...");
  const AM = await mkA("HHHHM1");
  const ms = await startAttempt(s6.id, AM.id);
  const mAtt = ms.ok ? ms.attemptId : "";
  await saveAnswer(s6.id, mAtt, q1.id, idOf(q1, "B")); // đúng
  await saveAnswer(s6.id, mAtt, q4.id, idOf(q4, "A")); // sai (đúng là C)
  await saveAnswer(s6.id, mAtt, q3.id, "   "); // để trống: không tính là đã trả lời
  const live = await getAssignmentResults(t1.id, AM.id);
  const liveRow = live?.rows.find((r) => r.student.id === s6.id);
  check("bảng điểm: lượt đang làm có số câu đã trả lời (bỏ câu trống)", liveRow?.state === "IN_PROGRESS" && liveRow.attempts[0]?.answered === 2, liveRow?.attempts);
  check("bảng điểm: có trạng thái bài, giờ đóng", live?.assignment.status === "OPEN" && live.assignment.closeAt === null);
  const liveDetail = await getTeacherAttemptDetail(t1.id, AM.id, mAtt);
  check("giáo viên xem được bài đang làm: thông tin học sinh, đã trả lời 2/4", liveDetail?.student.email === "s6" + DOMAIN && liveDetail.answered === 2 && liveDetail.total === 4 && liveDetail.attempt.status === "IN_PROGRESS", liveDetail?.attempt);
  const li1 = liveDetail?.items.find((i) => i.questionId === q1.id);
  const li4 = liveDetail?.items.find((i) => i.questionId === q4.id);
  const li3 = liveDetail?.items.find((i) => i.questionId === q3.id);
  check("chấm tạm: câu đúng, câu sai, câu trống", li1?.outcome === "CORRECT" && li1.earned === 2.5 && li4?.outcome === "WRONG" && li4.earned === 0 && li3?.outcome === "UNANSWERED");
  check("giáo viên thấy đáp án học sinh chọn và đáp án đúng", li4?.choices.find((c) => c.chosen)?.label === "A" && li4.choices.find((c) => c.isCorrect)?.label === "C");
  check("chấm tạm không ghi điểm vào CSDL", (await db.attempt.findUniqueOrThrow({ where: { id: mAtt } })).score === null);
  check("giáo viên khác không xem được bài làm", (await getTeacherAttemptDetail(t2.id, AM.id, mAtt)) === null);
  check("sai bài giao (lượt không thuộc bài giao này): không thấy", (await getTeacherAttemptDetail(t1.id, A1.id, mAtt)) === null);
  check("lượt không tồn tại: null", (await getTeacherAttemptDetail(t1.id, AM.id, "khong-co")) === null);
  await submitAttempt(s6.id, mAtt);
  const doneDetail = await getTeacherAttemptDetail(t1.id, AM.id, mAtt);
  check("sau khi nộp: điểm đã chốt và khớp chấm lại", doneDetail?.attempt.status === "SUBMITTED" && doneDetail.attempt.score === 2.5 && doneDetail.items.find((i) => i.questionId === q1.id)?.outcome === "CORRECT", doneDetail?.attempt);
  const doneRows = await getAssignmentResults(t1.id, AM.id);
  check("bảng điểm: lượt đã nộp không còn 'answered'", doneRows?.rows.find((r) => r.student.id === s6.id)?.attempts[0]?.answered === null);

  // ===== Cấp thêm lượt, cộng phút, hủy lượt =====
  console.log("Cấp thêm lượt, cộng phút, hủy lượt...");
  {
  const T0 = new Date();
  const CLOSE = new Date(T0.getTime() + 3_600_000);
  const AG = await mkA("HHHHG1", { classId: cls.id, maxAttempts: 1, closeAt: CLOSE });
  const g1 = await startAttempt(s5.id, AG.id, T0);
  await submitAttempt(s5.id, g1.ok ? g1.attemptId : "", T0);
  check("cấp lượt: hết lượt thì bị chặn", !(await startAttempt(s5.id, AG.id, T0)).ok);
  check("cấp lượt: giáo viên khác không cấp được", (await setStudentGrant(t2.id, AG.id, { studentId: s5.id, extraAttempts: 1, closeAt: null })) === "not_found");
  check("cấp lượt: học sinh chờ duyệt không cấp được", (await setStudentGrant(t1.id, AG.id, { studentId: s2.id, extraAttempts: 1, closeAt: null })) === "student_not_found");
  check("cấp lượt: người ngoài lớp không cấp được", (await setStudentGrant(t1.id, AG.id, { studentId: s6.id, extraAttempts: 1, closeAt: null })) === "student_not_found");
  check("cấp lượt: lưu được", (await setStudentGrant(t1.id, AG.id, { studentId: s5.id, extraAttempts: 1, closeAt: null })) === "saved");
  const g2 = await startAttempt(s5.id, AG.id, T0);
  check("cấp lượt: được làm lượt thứ 2 sau khi cấp", g2.ok && !g2.resumed);
  check("cấp lượt: lượt thứ 3 vẫn bị chặn", (await submitAttempt(s5.id, g2.ok ? g2.attemptId : "", T0)).ok && !(await startAttempt(s5.id, AG.id, T0)).ok);
  check("cấp lượt: chỉ riêng em được cấp (em khác trong lớp không có thêm)", (await startAttempt(s1.id, AG.id, T0)).ok && !(await (async () => { const r = await startAttempt(s1.id, AG.id, T0); return r.ok && !r.resumed; })()));
  const LATE = new Date(CLOSE.getTime() + 600_000);
  check("bài đã đóng: không cấp giờ riêng thì không bắt đầu được", !(await startAttempt(s5.id, AG.id, LATE)).ok);
  const CLOSE2 = new Date(CLOSE.getTime() + 7_200_000);
  await setStudentGrant(t1.id, AG.id, { studentId: s5.id, extraAttempts: 2, closeAt: CLOSE2 });
  const g3 = await startAttempt(s5.id, AG.id, LATE);
  check("bài đã đóng: có giờ đóng riêng thì làm được", g3.ok);
  const g3a = g3.ok ? await db.attempt.findUniqueOrThrow({ where: { id: g3.attemptId } }) : null;
  check("giờ đóng riêng: hạn nộp tính theo thời gian làm bài", g3a?.deadlineAt.getTime() === LATE.getTime() + 45 * 60_000, g3a?.deadlineAt);
  check("giờ đóng riêng: em khác vẫn bị chặn khi bài đã đóng", (await startAttempt(s1.id, AG.id, LATE)).ok === false);
  const grants = await listGrants(t1.id, AG.id);
  check("danh sách cấp riêng đúng", grants.get(s5.id)?.extraAttempts === 2 && grants.size === 1);
  check("bỏ phần cấp thêm: xóa bản ghi", (await setStudentGrant(t1.id, AG.id, { studentId: s5.id, extraAttempts: 0, closeAt: null })) === "cleared" && (await db.attemptGrant.count({ where: { assignmentId: AG.id } })) === 0);

  // Cộng phút cho lượt đang làm
  const AE = await mkA("HHHHE1");
  const e1 = await startAttempt(s6.id, AE.id, T0);
  const eAtt = e1.ok ? e1.attemptId : "";
  const before = (await db.attempt.findUniqueOrThrow({ where: { id: eAtt } })).deadlineAt;
  const ext = await extendAttemptDeadline(t1.id, AE.id, eAtt, 10, T0);
  check("cộng phút: hạn nộp tăng đúng 10 phút", ext.kind === "ok" && ext.deadlineAt.getTime() === before.getTime() + 600_000, ext);
  check("cộng phút: giáo viên khác không cộng được", (await extendAttemptDeadline(t2.id, AE.id, eAtt, 10, T0)).kind === "not_found");
  check("cộng phút: sai bài giao thì không thấy", (await extendAttemptDeadline(t1.id, AG.id, eAtt, 10, T0)).kind === "not_found");
  const afterExp = new Date(before.getTime() + 600_000 + 60_000);
  check("cộng phút: lượt đã quá hạn hẳn thì không gia hạn", (await extendAttemptDeadline(t1.id, AE.id, eAtt, 10, afterExp)).kind === "not_in_progress");
  await submitAttempt(s6.id, eAtt, T0);
  check("cộng phút: lượt đã nộp thì không gia hạn", (await extendAttemptDeadline(t1.id, AE.id, eAtt, 10, T0)).kind === "not_in_progress");

  // Hủy lượt
  const AV = await mkA("HHHHV1", { maxAttempts: 2 });
  const v1 = await startAttempt(s3.id, AV.id, T0);
  const vAtt = v1.ok ? v1.attemptId : "";
  await saveAnswer(s3.id, vAtt, q1.id, idOf(q1, "B"), T0);
  check("hủy: giáo viên khác không hủy được", (await voidAttempt(t2.id, AV.id, vAtt, "x")) === "not_found");
  check("hủy: sai bài giao thì không thấy", (await voidAttempt(t1.id, AE.id, vAtt, "x")) === "not_found");
  check("hủy lượt đang làm", (await voidAttempt(t1.id, AV.id, vAtt, "Rời tab nhiều lần", T0)) === "voided");
  const vRow = await db.attempt.findUniqueOrThrow({ where: { id: vAtt } });
  check("hủy: ghi trạng thái, lý do, bỏ điểm", vRow.status === "VOIDED" && vRow.voidReason === "Rời tab nhiều lần" && vRow.score === null && vRow.voidedAt !== null);
  check("hủy hai lần: báo đã hủy", (await voidAttempt(t1.id, AV.id, vAtt, "y")) === "already_voided");
  const vSave = await saveAnswer(s3.id, vAtt, q4.id, idOf(q4, "C"), T0);
  check("hủy: học sinh không lưu thêm đáp án được", !vSave.ok);
  check("hủy: không nộp được (nộp không đổi trạng thái)", (await submitAttempt(s3.id, vAtt, T0)).ok && (await db.attempt.findUniqueOrThrow({ where: { id: vAtt } })).status === "VOIDED");
  const vView = await loadAttemptView(s3.id, vAtt, T0);
  check("hủy: học sinh mở lượt thấy thông báo hủy kèm lý do", vView.kind === "voided" && vView.reason === "Rời tab nhiều lần");
  check("hủy: không có kết quả / xem lại / điểm", (await getAttemptResult(s3.id, vAtt, T0)) === null && (await getAttemptReview(s3.id, vAtt, T0)).kind === "not-found");
  const v2 = await startAttempt(s3.id, AV.id, T0);
  check("hủy: vẫn còn lượt thì làm lượt mới được (lượt hủy tính là đã dùng)", v2.ok && !v2.resumed);
  await submitAttempt(s3.id, v2.ok ? v2.attemptId : "", T0);
  check("hủy: lượt bị hủy đã dùng một lượt nên hết lượt", !(await startAttempt(s3.id, AV.id, T0)).ok);
  const vRes = await getAssignmentResults(t1.id, AV.id, "name", T0);
  const vS3 = vRes?.rows.find((r) => r.student.id === s3.id);
  check("hủy: bảng điểm giữ cả hai lượt, chỉ lượt không hủy có điểm", vS3?.attempts.length === 2 && vS3.attempts[0].status === "VOIDED" && vS3.attempts[0].voidReason === "Rời tab nhiều lần" && vS3.best === (await db.attempt.findFirstOrThrow({ where: { assignmentId: AV.id, studentId: s3.id, attemptNo: 2 } })).score);
  check("hủy: số lượt đã nộp chỉ đếm lượt không hủy", vRes?.counts.submittedAttempts === 1, vRes?.counts);
  const vDetail = await getTeacherAttemptDetail(t1.id, AV.id, vAtt, T0);
  check("hủy: giáo viên vẫn xem được bài đã hủy (kèm lý do)", vDetail?.attempt.status === "VOIDED" && vDetail.attempt.voidReason === "Rời tab nhiều lần" && vDetail.items.find((i) => i.questionId === q1.id)?.outcome === "CORRECT");

  // Hủy lượt đã nộp: điểm biến khỏi mọi thống kê và bảng xếp hạng
  const AV2 = await mkA("HHHHV2", { maxAttempts: 1, showLeaderboard: true });
  const w1 = await startAttempt(s4.id, AV2.id, T0);
  const wAtt = w1.ok ? w1.attemptId : "";
  await saveAnswer(s4.id, wAtt, q1.id, idOf(q1, "B"), T0);
  await submitAttempt(s4.id, wAtt, T0);
  check("hủy lượt đã nộp: có điểm trước khi hủy", ((await getAssignmentResults(t1.id, AV2.id, "name", T0))?.summary.count ?? 0) === 1);
  check("hủy lượt đã nộp: thành công", (await voidAttempt(t1.id, AV2.id, wAtt, "Gian lận", T0)) === "voided");
  const wRes = await getAssignmentResults(t1.id, AV2.id, "name", T0);
  check("hủy lượt đã nộp: biến khỏi thống kê điểm", wRes?.summary.count === 0 && wRes.counts.submittedAttempts === 0 && wRes.rows[0]?.best === null, wRes?.summary);
  const wBoard = await getLeaderboardForTeacher(t1.id, AV2.id);
  check("hủy lượt đã nộp: biến khỏi bảng xếp hạng", (wBoard?.board.top.length ?? 0) === 0, wBoard?.board);
  check("hủy lượt đã nộp: học sinh không xem lại được", (await getReviewAccess(s4.id, wAtt, T0)) === null && (await getAttemptResult(s4.id, wAtt, T0)) === null);

  // Nộp và hủy cùng lúc: dù thứ tự nào, kết quả cuối luôn là đã hủy, không điểm
  const AV4 = await mkA("HHHHV4", { maxAttempts: 1 });
  const rr = await startAttempt(s6.id, AV4.id, T0);
  const rrAtt = rr.ok ? rr.attemptId : "";
  await saveAnswer(s6.id, rrAtt, q1.id, idOf(q1, "B"), T0);
  await Promise.all([submitAttempt(s6.id, rrAtt, T0), voidAttempt(t1.id, AV4.id, rrAtt, "Đua nhau", T0)]);
  const rrRow = await db.attempt.findUniqueOrThrow({ where: { id: rrAtt } });
  check("nộp và hủy cùng lúc: cuối cùng là đã hủy, không điểm", rrRow.status === "VOIDED" && rrRow.score === null, rrRow);
  }

  // ===== Ảnh đại diện =====
  console.log("Ảnh đại diện...");
  {
    const png = (n: number) => {
      const b = new Uint8Array(n);
      b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      return b;
    };
    const fileOf = (url: string | null) => path.join(process.cwd(), "uploads", "avatars", avatarFileFromUrl(url) ?? "khong-co");
    const urlOf = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).avatarUrl;

    const r1 = await setUserAvatar(s5.id, png(1000));
    const url1 = await urlOf(s5.id);
    check("avatar: đổi ảnh thành công, lưu đường dẫn do hệ thống sinh", r1.ok && avatarFileFromUrl(url1) !== null && existsSync(fileOf(url1)), url1);
    check("avatar: ảnh KHÔNG đọc được qua đường công khai /api/uploads", (await readImage(avatarFileFromUrl(url1)!)) === null);
    check("avatar: đọc được qua kho ảnh đại diện (đường cần đăng nhập)", (await readAvatarFile(avatarFileFromUrl(url1)!)) !== null);
    check("avatar: tên file lạ (../) bị chặn", (await readAvatarFile("../../.env")) === null && (await readAvatarFile("a/b.png")) === null);

    const r2 = await setUserAvatar(s5.id, png(2000));
    const url2 = await urlOf(s5.id);
    check("avatar: đổi lần hai được đường dẫn mới, file cũ bị xóa, file mới có", r2.ok && url2 !== url1 && !existsSync(fileOf(url1)) && existsSync(fileOf(url2)));

    const fake = await setUserAvatar(s5.id, new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"));
    check("avatar: file giả ảnh (SVG/HTML) bị từ chối, ảnh cũ giữ nguyên", !fake.ok && (await urlOf(s5.id)) === url2 && existsSync(fileOf(url2)));
    const big = await setUserAvatar(s5.id, png(600 * 1024));
    check("avatar: ảnh quá lớn bị từ chối", !big.ok && (await urlOf(s5.id)) === url2);
    check("avatar: ảnh của người khác không bị ảnh hưởng", (await urlOf(s6.id)) === null);

    // Mọi tài khoản khác thấy được: bảng điểm của giáo viên trả kèm ảnh
    const board = await getAssignmentResults(t1.id, A1.id);
    const row5 = board?.rows.find((r) => r.student.id === s5.id);
    check("avatar: bảng điểm của giáo viên hiện ảnh của học sinh (đồng bộ)", board !== null && (row5 === undefined || row5.student.avatarUrl === url2));
    const cr = await getClassResults(t1.id, cls.id);
    check("avatar: bảng điểm cả lớp trả kèm ảnh", cr?.book.rows.find((r) => r.student.id === s5.id)?.student.avatarUrl === url2);

    await clearUserAvatar(s5.id);
    check("avatar: xóa ảnh: về null và file bị xóa", (await urlOf(s5.id)) === null && !existsSync(fileOf(url2)));
    await clearUserAvatar(s5.id); // xóa khi không có ảnh: không lỗi
    check("avatar: xóa khi chưa có ảnh không gây lỗi", true);
  }

  // ===== Sửa và xóa bài giao =====
  console.log("Sửa và xóa bài giao...");
  const AX = await mkA("HHHHX1");
  const newClose = new Date(Date.now() + 5 * 86_400_000);
  check("giáo viên sửa giờ đóng và số lần làm của bài mình", (await updateAssignmentWindow(t1.id, AX.id, { openAt: null, closeAt: newClose, maxAttempts: 4 })) === "ok");
  const axRow = await db.assignment.findUniqueOrThrow({ where: { id: AX.id } });
  check("giá trị mới được lưu, các trường khác giữ nguyên", axRow.maxAttempts === 4 && axRow.closeAt?.getTime() === newClose.getTime() && axRow.openAt === null && axRow.durationMin === 45 && axRow.examId === exam.id);
  check("giáo viên khác không sửa được bài của người khác", (await updateAssignmentWindow(t2.id, AX.id, { openAt: null, closeAt: null, maxAttempts: 9 })) === "not_found" && (await db.assignment.findUniqueOrThrow({ where: { id: AX.id } })).maxAttempts === 4);
  check("đề luyện tập công khai của kho đề không sửa được", (await updateAssignmentWindow(t1.id, AE.id, { openAt: null, closeAt: null, maxAttempts: 9 })) === "not_found");
  check("bài không tồn tại: not_found", (await updateAssignmentWindow(t1.id, "khong-co", { openAt: null, closeAt: null, maxAttempts: 1 })) === "not_found");

  // Gia hạn: bài đã đóng (quá giờ đóng) thì học sinh không vào được; sửa giờ đóng sang tương lai thì vào được.
  const AZ = await mkA("HHHHZ1", { closeAt: new Date(Date.now() - 3_600_000) });
  const zBefore = await startAttempt(s4.id, AZ.id);
  check("bài đã quá giờ đóng: không bắt đầu được", !zBefore.ok, zBefore);
  await updateAssignmentWindow(t1.id, AZ.id, { openAt: null, closeAt: new Date(Date.now() + 3_600_000), maxAttempts: 2 });
  const zAfter = await startAttempt(s4.id, AZ.id);
  check("sau khi gia hạn: bắt đầu được", zAfter.ok, zAfter);
  check("bài đã có lượt làm: không xóa được, vẫn còn", (await deleteAssignmentIfEmpty(t1.id, AZ.id)) === "has_attempts" && (await db.assignment.count({ where: { id: AZ.id } })) === 1);
  check("lượt làm của học sinh còn nguyên sau khi thử xóa", (await db.attempt.count({ where: { assignmentId: AZ.id } })) === 1);

  check("giáo viên khác không xóa được bài của người khác", (await deleteAssignmentIfEmpty(t2.id, AX.id)) === "not_found" && (await db.assignment.count({ where: { id: AX.id } })) === 1);
  check("đề luyện tập công khai không xóa được", (await deleteAssignmentIfEmpty(t1.id, AE.id)) !== "deleted" && (await db.assignment.count({ where: { id: AE.id } })) === 1);
  check("bài chưa có ai làm: xóa được", (await deleteAssignmentIfEmpty(t1.id, AX.id)) === "deleted" && (await db.assignment.count({ where: { id: AX.id } })) === 0);
  check("xóa bài đã xóa: not_found", (await deleteAssignmentIfEmpty(t1.id, AX.id)) === "not_found");

  // Học sinh bắt đầu làm đúng lúc giáo viên xóa: kết quả luôn nhất quán (hoặc xóa hết, hoặc còn cả bài lẫn lượt làm).
  for (let i = 0; i < 5; i++) {
    const AY = await mkA(`HHHHY${i}`);
    const [st, del] = await Promise.all([startAttempt(s3.id, AY.id), deleteAssignmentIfEmpty(t1.id, AY.id)]);
    const left = await db.assignment.count({ where: { id: AY.id } });
    const att = await db.attempt.count({ where: { assignmentId: AY.id } });
    check(`chạy song song (${i + 1}/5): không có lượt làm mồ côi`, (left === 0 && att === 0) || (left === 1 && att === 1), { st: st.ok, del, left, att });
  }

  // ===== Quên mật khẩu: mã dùng một lần, hết hạn, thay mã cũ, vô hiệu phiên cũ =====
  console.log("Quên mật khẩu...");
  const pu = await mk("pwreset", "STUDENT");
  const pu2 = await mk("pwreset2", "STUDENT");
  const newHash = hashSync("MatKhauMoi1", 4);
  const tok1 = await issueResetToken(pu.id);
  const stored = await db.passwordResetToken.findMany({ where: { userId: pu.id } });
  check("CSDL chỉ lưu bản băm của mã, không lưu mã gốc", stored.length === 1 && stored[0].tokenHash === hashResetToken(tok1) && stored[0].tokenHash !== tok1, stored);
  const tok2 = await issueResetToken(pu.id);
  check("xin mã mới thì mã cũ của người đó bị xóa (chỉ còn một mã)", (await db.passwordResetToken.count({ where: { userId: pu.id } })) === 1);
  check("mã cũ không dùng được nữa", (await consumeResetToken(tok1, newHash)) === false);
  await issueResetToken(pu2.id);
  check("mã của người khác không bị ảnh hưởng khi xin mã mới", (await db.passwordResetToken.count({ where: { userId: pu2.id } })) === 1);
  check("mã sai dạng bị từ chối", (await consumeResetToken("abc", newHash)) === false);
  check("mã không tồn tại bị từ chối", (await consumeResetToken("A".repeat(43), newHash)) === false);
  const before = await db.user.findUniqueOrThrow({ where: { id: pu.id }, select: { passwordHash: true, passwordChangedAt: true } });
  check("trước khi đổi: chưa có passwordChangedAt", before.passwordChangedAt === null);
  // Hai yêu cầu cùng lúc với cùng một mã: chỉ một yêu cầu thắng.
  const race = await Promise.all([consumeResetToken(tok2, hashSync("DuaNhau1A", 4)), consumeResetToken(tok2, hashSync("DuaNhau2B", 4))]);
  check("hai yêu cầu cùng lúc với một mã: đúng một yêu cầu thắng", race.filter(Boolean).length === 1, race);
  const after = await db.user.findUniqueOrThrow({ where: { id: pu.id }, select: { passwordHash: true, passwordChangedAt: true } });
  check("mật khẩu đã đổi và ghi passwordChangedAt", after.passwordHash !== before.passwordHash && after.passwordChangedAt !== null);
  check("dùng lại mã đã dùng bị từ chối", (await consumeResetToken(tok2, newHash)) === false);
  check("phiên cấp trước lúc đổi mật khẩu bị vô hiệu; phiên mới thì không", isSessionRevoked(Math.floor(Date.now() / 1000) - 3600, after.passwordChangedAt) && !isSessionRevoked(Math.floor(Date.now() / 1000) + 1, after.passwordChangedAt));
  check("đổi mật khẩu của người này không đụng tài khoản khác", (await db.user.findUniqueOrThrow({ where: { id: pu2.id }, select: { passwordChangedAt: true } })).passwordChangedAt === null);
  // Hết hạn: tạo mã với thời điểm cách đây 31 phút.
  const tokOld = await issueResetToken(pu2.id, new Date(Date.now() - 31 * 60_000));
  check("mã quá 30 phút bị từ chối", (await consumeResetToken(tokOld, newHash)) === false);
  check("mã hết hạn không đổi mật khẩu", (await db.user.findUniqueOrThrow({ where: { id: pu2.id }, select: { passwordChangedAt: true } })).passwordChangedAt === null);
  // Đặt lại thành công thì các mã khác còn lại của người đó bị xóa.
  const tokNew = await issueResetToken(pu2.id);
  check("mã còn hạn dùng được", (await consumeResetToken(tokNew, newHash)) === true);
  check("sau khi đặt lại, không còn mã nào chưa dùng của người đó", (await db.passwordResetToken.count({ where: { userId: pu2.id, usedAt: null } })) === 0);
  // Xóa người dùng thì mã đi theo (khóa ngoại CASCADE).
  await db.user.delete({ where: { id: pu.id } });
  check("xóa người dùng thì mã của họ bị xóa theo", (await db.passwordResetToken.count({ where: { userId: pu.id } })) === 0);

  console.log(`\nKẾT QUẢ: ${pass} đạt, ${fail} lỗi`);
  if (fail > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    const removed = await cleanup();
    console.log(`Đã dọn ${removed} tài khoản thử (@itest.local). Bảng môn học giữ nguyên (${await db.subject.count()} môn).`);
    await db.$disconnect();
  });
