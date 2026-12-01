/**
 * Nạp / xóa KHO ĐỀ LUYỆN TẬP công khai (dùng chung cho prisma/practice.ts và prisma/demo.ts).
 *
 * AN TOÀN: chỉ tạo và chỉ xóa dữ liệu thuộc đúng tài khoản PRACTICE_OWNER_EMAIL (đuôi @demo.local).
 * Không đụng bảng môn học. Nội dung câu hỏi ở src/lib/practice-data (đã được test kiểm từng câu).
 */
import { hashSync } from "bcryptjs";
import { db } from "../src/lib/db";
import { generateCode } from "../src/lib/class-code";
import { PRACTICE_POINTS_PER_QUESTION, PRACTICE_SUBJECTS } from "../src/lib/practice-data";
import { SINGLE_LABELS } from "../src/lib/question-schemas";

export const PRACTICE_OWNER_EMAIL = "kho.de@demo.local";
const MAX_ATTEMPTS = 20;

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

/** Xóa toàn bộ kho đề (lượt làm của học sinh trên kho đề, bài giao, đề, câu hỏi, tài khoản chủ). */
export async function clearPractice(): Promise<void> {
  const owner = await db.user.findUnique({ where: { email: PRACTICE_OWNER_EMAIL }, select: { id: true } });
  if (!owner) return;
  await db.attempt.deleteMany({ where: { assignment: { exam: { ownerId: owner.id } } } });
  await db.assignment.deleteMany({ where: { exam: { ownerId: owner.id } } });
  await db.exam.deleteMany({ where: { ownerId: owner.id } });
  await db.question.deleteMany({ where: { authorId: owner.id } });
  await db.user.delete({ where: { id: owner.id } });
}

/** Xóa kho đề cũ rồi tạo lại từ đầu: chạy nhiều lần vẫn ra đúng một bộ đề, không trùng. */
export async function seedPractice(password: string): Promise<{ exams: number; questions: number }> {
  await clearPractice();
  const owner = await db.user.create({
    data: { email: PRACTICE_OWNER_EMAIL, name: "Kho đề luyện tập", role: "TEACHER", passwordHash: hashSync(password, 10) },
  });

  let exams = 0;
  let questions = 0;
  for (const subject of PRACTICE_SUBJECTS) {
    const row = await db.subject.findUnique({ where: { name: subject.subject }, select: { id: true } });
    if (!row) throw new Error(`Chưa có môn "${subject.subject}" trong CSDL. Chạy npm run db:seed trước.`);

    for (const topic of subject.topics) {
      const ids: string[] = [];
      for (const pq of topic.questions) {
        const created = await db.question.create({
          data: {
            authorId: owner.id,
            subjectId: row.id,
            type: "SINGLE_CHOICE",
            level: pq.level,
            topic: topic.topic,
            content: pq.content,
            explanation: pq.explanation,
            options: {
              create: pq.options.map((content, i) => ({ label: SINGLE_LABELS[i], content, isCorrect: i === pq.correct })),
            },
          },
          select: { id: true },
        });
        ids.push(created.id);
      }
      questions += ids.length;

      const exam = await db.exam.create({
        data: {
          ownerId: owner.id,
          subjectId: row.id,
          title: topic.title,
          topic: topic.topic,
          description: `Đề luyện tập ${ids.length} câu chọn một đáp án.`,
          questions: { create: ids.map((questionId, i) => ({ questionId, position: i + 1, points: PRACTICE_POINTS_PER_QUESTION })) },
        },
        select: { id: true },
      });

      // Mã bài giao phải duy nhất: thử lại vài lần nếu trùng (giống actions/assignments.ts).
      let made = false;
      for (let attempt = 0; attempt < 5 && !made; attempt++) {
        try {
          await db.assignment.create({
            data: {
              examId: exam.id,
              classId: null,
              isPublic: true,
              code: generateCode(),
              openAt: null,
              closeAt: null,
              durationMin: subject.durationMin,
              maxAttempts: MAX_ATTEMPTS,
              shuffleQuestions: false,
              shuffleOptions: true,
              showAnswers: "AFTER_SUBMIT",
            },
          });
          made = true;
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
        }
      }
      if (!made) throw new Error("Không sinh được mã bài giao, hãy chạy lại.");
      exams++;
    }
  }
  return { exams, questions };
}
