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
    // Chỉ tính các đề ĐÃ GIAO: đề chưa giao thì sửa câu hỏi không ảnh hưởng bài làm nào.
    select: {
      id: true,
      subjectId: true,
      // Đếm riêng: đề ĐÃ GIAO (khóa sửa hẳn) và MỌI đề (khóa đổi môn).
      _count: { select: { examQuestions: { where: { exam: { assignments: { some: {} } } } } } },
      examQuestions: { take: 1, select: { examId: true } },
    },
  });
  if (!existing) return { message: "Không tìm thấy câu hỏi." };

  // Câu đã nằm trong một đề (kể cả đề chưa giao) thì không đổi môn: đề chỉ được chứa câu cùng môn
  // (addQuestionToExam kiểm tra điều này, nên đổi môn ở đây sẽ đi vòng qua quy tắc đó).
  if (existing.subjectId !== q.subjectId && existing.examQuestions.length > 0) {
    return { errors: { subjectId: ["Câu hỏi đang nằm trong một đề nên không đổi môn được. Hãy bỏ câu khỏi đề hoặc nhân bản câu hỏi."] } };
  }

  // Câu nằm trong đề đã giao: sửa sẽ làm đổi kết quả các bài đã chấm (đáp án có id riêng).
  if (existing._count.examQuestions > 0) {
    return { message: "Câu hỏi này nằm trong đề đã giao nên không sửa trực tiếp được. Hãy nhân bản câu hỏi rồi sửa bản sao." };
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

/** Tạo bản sao (cùng nội dung, đáp án, ảnh) để sửa tiếp, dùng khi câu gốc bị khóa vì đã giao. */
export async function duplicateQuestion(questionId: string) {
  const user = await requireRole("TEACHER");
  const source = await db.question.findFirst({
    where: { id: questionId, authorId: user.id, deletedAt: null },
    include: { options: true },
  });
  if (!source) return;

  const copy = await db.question.create({
    data: {
      authorId: user.id,
      subjectId: source.subjectId,
      type: source.type,
      content: source.content,
      imageUrl: source.imageUrl,
      explanation: source.explanation,
      topic: source.topic,
      level: source.level,
      correctText: source.correctText,
      options: {
        create: source.options.map((o) => ({ label: o.label, content: o.content, isCorrect: o.isCorrect })),
      },
    },
    select: { id: true },
  });
  revalidatePath("/teacher/questions");
  redirect(`/teacher/questions/${copy.id}/edit`);
}
