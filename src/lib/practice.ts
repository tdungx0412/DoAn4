import "server-only";
import { db } from "@/lib/db";
import {
  buildPracticeCatalog,
  compareSubjectNames,
  pickSubject,
  type PracticeExamRow,
  type PracticeTopicGroup,
} from "@/lib/practice-catalog";

export type PracticeCatalog = {
  subjects: { id: string; name: string; examCount: number }[];
  selectedSubjectId: string | null;
  topics: PracticeTopicGroup[];
};

/** Điều kiện của một đề luyện tập công khai đang hoạt động (classId = null để chắc chắn không lẫn bài của lớp). */
const PUBLIC_WHERE = { isPublic: true, isActive: true, classId: null } as const;

/**
 * Kho đề luyện tập cho học sinh. Chỉ chọn các trường hiển thị: KHÔNG đọc phương án hay đáp án đúng.
 * Lượt làm chỉ lấy của chính học sinh này.
 */
export async function getPracticeCatalog(
  studentId: string,
  requestedSubjectId?: string,
  now: Date = new Date(),
): Promise<PracticeCatalog> {
  const rows = await db.assignment.findMany({
    where: PUBLIC_WHERE,
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      durationMin: true,
      maxAttempts: true,
      exam: {
        select: {
          subjectId: true,
          topic: true,
          title: true,
          subject: { select: { name: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  const exams: PracticeExamRow[] = rows.map((r) => ({
    assignmentId: r.id,
    subjectId: r.exam.subjectId,
    topic: r.exam.topic,
    title: r.exam.title,
    questionCount: r.exam._count.questions,
    durationMin: r.durationMin,
    maxAttempts: r.maxAttempts,
  }));

  const bySubject = new Map<string, { id: string; name: string; examCount: number }>();
  for (const r of rows) {
    const s = bySubject.get(r.exam.subjectId);
    if (s) s.examCount++;
    else bySubject.set(r.exam.subjectId, { id: r.exam.subjectId, name: r.exam.subject.name, examCount: 1 });
  }
  const subjects = [...bySubject.values()].sort((a, b) => compareSubjectNames(a.name, b.name));
  const selectedSubjectId = pickSubject(
    subjects.map((s) => s.id),
    requestedSubjectId,
  );
  if (!selectedSubjectId) return { subjects, selectedSubjectId, topics: [] };

  const ids = exams.filter((e) => e.subjectId === selectedSubjectId).map((e) => e.assignmentId);
  const attempts = await db.attempt.findMany({
    where: { studentId, assignmentId: { in: ids } },
    select: { assignmentId: true, status: true, score: true, deadlineAt: true },
  });
  return { subjects, selectedSubjectId, topics: buildPracticeCatalog(exams, attempts, selectedSubjectId, now) };
}

/** Số đề luyện tập đang mở (cho ô trên trang chủ học sinh). */
export async function countPracticeExams(): Promise<{ exams: number; subjects: number }> {
  const rows = await db.assignment.findMany({ where: PUBLIC_WHERE, select: { exam: { select: { subjectId: true } } } });
  return { exams: rows.length, subjects: new Set(rows.map((r) => r.exam.subjectId)).size };
}
