import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { QUESTION_LEVELS, QUESTION_TYPES } from "@/lib/question-schemas";

export const PAGE_SIZE = 15;

export type QuestionFilters = {
  q?: string;
  subjectId?: string;
  level?: string;
  type?: string;
  topic?: string;
  page?: number;
  /** Bỏ các câu đã nằm trong đề này (dùng khi chọn câu cho đề). */
  excludeExamId?: string;
};

/** Danh sách câu hỏi của một giáo viên (chưa xóa), có lọc và phân trang. */
export async function listQuestions(authorId: string, filters: QuestionFilters) {
  const where: Prisma.QuestionWhereInput = { authorId, deletedAt: null };

  if (filters.excludeExamId) where.examQuestions = { none: { examId: filters.excludeExamId } };
  if (filters.q?.trim()) where.content = { contains: filters.q.trim() };
  if (filters.subjectId) where.subjectId = filters.subjectId;
  if (filters.topic?.trim()) where.topic = { contains: filters.topic.trim() };
  // Chỉ nhận giá trị nằm trong danh sách cho phép, bỏ qua giá trị lạ trên URL.
  if (filters.level && (QUESTION_LEVELS as readonly string[]).includes(filters.level)) {
    where.level = filters.level as (typeof QUESTION_LEVELS)[number];
  }
  if (filters.type && (QUESTION_TYPES as readonly string[]).includes(filters.type)) {
    where.type = filters.type as (typeof QUESTION_TYPES)[number];
  }

  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const [total, items] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        type: true,
        content: true,
        imageUrl: true,
        topic: true,
        level: true,
        createdAt: true,
        subject: { select: { name: true } },
      },
    }),
  ]);

  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Một câu hỏi kèm đáp án, chỉ trả về nếu là của giáo viên này. */
export async function getQuestionForEdit(authorId: string, id: string) {
  return db.question.findFirst({
    where: { id, authorId, deletedAt: null },
    include: {
      options: { orderBy: { label: "asc" } },
      // Số đề ĐÃ GIAO đang dùng câu này: > 0 thì khóa sửa (đã có thể có bài làm tham chiếu đáp án).
      _count: { select: { examQuestions: { where: { exam: { assignments: { some: {} } } } } } },
    },
  });
}
