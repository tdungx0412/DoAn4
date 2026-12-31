"use server";

import * as z from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { CreateExamSchema, ExamSchema } from "@/lib/assignment-schemas";
import { distributeEvenly, moveItem, parsePoints } from "@/lib/exam-scoring";
import { lockExamRow } from "@/lib/exam-lock";
import { getOwnedExamState } from "@/lib/exams";

export type ExamFormState =
  | { errors?: Record<string, string[]>; message?: string; ok?: boolean; values?: { title?: string; description?: string; subjectId?: string } }
  | undefined;

export type PointsFormState = { ok?: boolean; message?: string; rowErrors?: Record<string, string> } | undefined;

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const LOCKED_MESSAGE = "Đề này đã được giao nên không đổi được danh sách câu và điểm. Hãy nhân bản đề để chỉnh sửa.";

// ---------- Đề thi ----------

export async function createExam(_state: ExamFormState, formData: FormData): Promise<ExamFormState> {
  const user = await requireRole("TEACHER");
  const values = { title: str(formData.get("title")), description: str(formData.get("description")), subjectId: str(formData.get("subjectId")) };

  const parsed = CreateExamSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    subjectId: formData.get("subjectId"),
  });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  const { title, description, subjectId } = parsed.data;

  if ((await db.subject.count({ where: { id: subjectId } })) === 0) {
    return { errors: { subjectId: ["Môn học không tồn tại."] }, values };
  }

  const exam = await db.exam.create({
    data: { ownerId: user.id, subjectId, title, description: description ?? null },
    select: { id: true },
  });
  revalidatePath("/teacher/exams");
  redirect(`/teacher/exams/${exam.id}`);
}

/** Đổi tên và mô tả: cho phép cả khi đề đã giao (không ảnh hưởng kết quả). */
export async function updateExamMeta(examId: string, _state: ExamFormState, formData: FormData): Promise<ExamFormState> {
  const user = await requireRole("TEACHER");
  const values = { title: str(formData.get("title")), description: str(formData.get("description")) };

  const parsed = ExamSchema.safeParse({ title: formData.get("title"), description: formData.get("description") });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };

  const result = await db.exam.updateMany({
    where: { id: examId, ownerId: user.id },
    data: { title: parsed.data.title, description: parsed.data.description ?? null },
  });
  if (result.count === 0) return { message: "Không tìm thấy đề.", values };

  revalidatePath(`/teacher/exams/${examId}`);
  revalidatePath("/teacher/exams");
  return { ok: true, values };
}

export async function duplicateExam(examId: string) {
  const user = await requireRole("TEACHER");
  const source = await db.exam.findFirst({
    where: { id: examId, ownerId: user.id },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!source) return;

  const copy = await db.exam.create({
    data: {
      ownerId: user.id,
      subjectId: source.subjectId,
      title: `${source.title} (bản sao)`.slice(0, 150),
      description: source.description,
      questions: {
        create: source.questions.map((q) => ({ questionId: q.questionId, position: q.position, points: q.points })),
      },
    },
    select: { id: true },
  });
  revalidatePath("/teacher/exams");
  redirect(`/teacher/exams/${copy.id}`);
}

/** Chỉ xóa được đề chưa từng giao (điều kiện nằm ngay trong câu truy vấn). */
export async function deleteExam(examId: string) {
  const user = await requireRole("TEACHER");
  await db.exam.deleteMany({ where: { id: examId, ownerId: user.id, assignments: { none: {} } } });
  revalidatePath("/teacher/exams");
  redirect("/teacher/exams");
}

// ---------- Câu trong đề ----------

export async function addQuestionToExam(examId: string, questionId: string) {
  const user = await requireRole("TEACHER");
  const exam = await getOwnedExamState(user.id, examId);
  if (!exam || exam.locked) return;

  // Câu phải của chính giáo viên, cùng môn với đề, chưa bị xóa.
  const question = await db.question.findFirst({
    where: { id: questionId, authorId: user.id, subjectId: exam.subjectId, deletedAt: null },
    select: { id: true },
  });
  if (!question) return;

  try {
    // Khóa dòng đề rồi mới tính số thứ tự và kiểm tra lại "đã giao chưa": hai lần thêm cùng lúc không trùng vị trí,
    // và đề vừa được giao ở tab khác thì không thêm được nữa.
    await db.$transaction(async (tx) => {
      if (!(await lockExamRow(tx, examId))) return;
      if ((await tx.assignment.count({ where: { examId } })) > 0) return;
      const last = await tx.examQuestion.aggregate({ where: { examId }, _max: { position: true } });
      await tx.examQuestion.create({ data: { examId, questionId, position: (last._max.position ?? 0) + 1, points: 1 } });
    });
  } catch (error) {
    // Bấm thêm hai lần: khóa chính (examId, questionId) chặn bản ghi thứ hai.
    if (!isUniqueViolation(error)) throw error;
  }
  revalidatePath(`/teacher/exams/${examId}`);
}

/** Đánh lại số thứ tự 1..n sau khi xóa hoặc đổi chỗ. */
async function renumber(examId: string, orderedQuestionIds: string[]) {
  await db.$transaction(
    orderedQuestionIds.map((questionId, i) =>
      db.examQuestion.update({
        where: { examId_questionId: { examId, questionId } },
        data: { position: i + 1 },
      }),
    ),
  );
}

export async function removeQuestionFromExam(examId: string, questionId: string) {
  const user = await requireRole("TEACHER");
  const exam = await getOwnedExamState(user.id, examId);
  if (!exam || exam.locked) return;

  await db.examQuestion.deleteMany({ where: { examId, questionId } });
  const rest = await db.examQuestion.findMany({
    where: { examId },
    orderBy: { position: "asc" },
    select: { questionId: true },
  });
  await renumber(examId, rest.map((r) => r.questionId));
  revalidatePath(`/teacher/exams/${examId}`);
}

export async function moveExamQuestion(examId: string, questionId: string, direction: "up" | "down") {
  const user = await requireRole("TEACHER");
  const exam = await getOwnedExamState(user.id, examId);
  if (!exam || exam.locked) return;

  const rows = await db.examQuestion.findMany({
    where: { examId },
    orderBy: { position: "asc" },
    select: { questionId: true },
  });
  const ids = rows.map((r) => r.questionId);
  const index = ids.indexOf(questionId);
  if (index === -1) return;

  await renumber(examId, moveItem(ids, index, direction));
  revalidatePath(`/teacher/exams/${examId}`);
}

// ---------- Điểm ----------

export async function saveExamPoints(examId: string, _state: PointsFormState, formData: FormData): Promise<PointsFormState> {
  const user = await requireRole("TEACHER");
  const exam = await getOwnedExamState(user.id, examId);
  if (!exam) return { message: "Không tìm thấy đề." };
  if (exam.locked) return { message: LOCKED_MESSAGE };

  const rows = await db.examQuestion.findMany({ where: { examId }, select: { questionId: true } });
  const rowErrors: Record<string, string> = {};
  const updates: { questionId: string; points: number }[] = [];

  for (const { questionId } of rows) {
    // Chỉ đọc điểm của các câu thật sự thuộc đề, bỏ qua mọi khóa lạ trong form.
    const points = parsePoints(str(formData.get(`points_${questionId}`)));
    if (points === null) rowErrors[questionId] = "Điểm từ 0,01 đến 100.";
    else updates.push({ questionId, points });
  }
  if (Object.keys(rowErrors).length > 0) return { rowErrors, message: "Có ô điểm chưa hợp lệ." };

  await db.$transaction(
    updates.map((u) =>
      db.examQuestion.update({ where: { examId_questionId: { examId, questionId: u.questionId } }, data: { points: u.points } }),
    ),
  );
  revalidatePath(`/teacher/exams/${examId}`);
  return { ok: true };
}

export async function distributeExamPoints(examId: string, _state: PointsFormState, _formData: FormData): Promise<PointsFormState> {
  void _formData;
  const user = await requireRole("TEACHER");
  const exam = await getOwnedExamState(user.id, examId);
  if (!exam) return { message: "Không tìm thấy đề." };
  if (exam.locked) return { message: LOCKED_MESSAGE };

  const rows = await db.examQuestion.findMany({
    where: { examId },
    orderBy: { position: "asc" },
    select: { questionId: true },
  });
  if (rows.length === 0) return { message: "Đề chưa có câu nào." };

  const points = distributeEvenly(rows.length, 10);
  await db.$transaction(
    rows.map((r, i) =>
      db.examQuestion.update({ where: { examId_questionId: { examId, questionId: r.questionId } }, data: { points: points[i] } }),
    ),
  );
  revalidatePath(`/teacher/exams/${examId}`);
  return { ok: true };
}
