"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { parseQuestionForm, type QuestionErrors } from "@/lib/question-schemas";

export type QuestionFormState = { errors?: QuestionErrors; message?: string } | undefined;

export async function createQuestion(_state: QuestionFormState, formData: FormData): Promise<QuestionFormState> {
  const user = await requireRole("TEACHER");

  const parsed = parseQuestionForm(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  const q = parsed.data;

  // Không tin subjectId từ trình duyệt.
  if ((await db.subject.count({ where: { id: q.subjectId } })) === 0) {
    return { errors: { subjectId: ["Môn học không tồn tại."] } };
  }

  await db.question.create({
    data: {
      authorId: user.id,
      subjectId: q.subjectId,
      type: q.type,
      content: q.content,
      imageUrl: q.imageUrl ?? null,
      explanation: q.explanation ?? null,
      topic: q.topic ?? null,
      level: q.level,
      correctText: q.correctText ?? null,
      options: { create: q.options },
    },
  });

  revalidatePath("/teacher/questions");
  redirect("/teacher/questions");
}

export async function updateQuestion(
  questionId: string,
  _state: QuestionFormState,
  formData: FormData,
): Promise<QuestionFormState> {
  const user = await requireRole("TEACHER");

  const parsed = parseQuestionForm(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  const q = parsed.data;

  if ((await db.subject.count({ where: { id: q.subjectId } })) === 0) {
    return { errors: { subjectId: ["Môn học không tồn tại."] } };
  }

  const existing = await db.question.findFirst({
    where: { id: questionId, authorId: user.id, deletedAt: null },
    select: { id: true, _count: { select: { examQuestions: true } } },
  });
  if (!existing) return { message: "Không tìm thấy câu hỏi." };

  // Câu đã nằm trong đề: sửa sẽ làm đổi kết quả các bài đã chấm (đáp án có id riêng).
  if (existing._count.examQuestions > 0) {
    return { message: "Câu hỏi này đã nằm trong đề thi nên không sửa trực tiếp được. Hãy tạo câu hỏi mới." };
  }

  await db.$transaction([
    db.question.update({
      where: { id: questionId },
      data: {
        subjectId: q.subjectId,
        type: q.type,
        content: q.content,
        imageUrl: q.imageUrl ?? null,
        explanation: q.explanation ?? null,
        topic: q.topic ?? null,
        level: q.level,
        correctText: q.correctText ?? null,
      },
    }),
    db.option.deleteMany({ where: { questionId } }),
    db.option.createMany({ data: q.options.map((o) => ({ ...o, questionId })) }),
  ]);

  revalidatePath("/teacher/questions");
  redirect("/teacher/questions");
}

/** Xóa mềm: câu vẫn còn trong đề đã dùng, chỉ biến mất khỏi ngân hàng câu hỏi. */
export async function deleteQuestion(questionId: string) {
  const user = await requireRole("TEACHER");
  await db.question.updateMany({
    where: { id: questionId, authorId: user.id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  revalidatePath("/teacher/questions");
}
