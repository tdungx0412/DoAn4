import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ConfirmButton } from "@/components/confirm-button";
import { ExamForm } from "@/components/exam-form";
import { ExamQuestionList, type ExamRow } from "@/components/exam-question-list";
import { inputClass } from "@/components/field";
import { MathText } from "@/components/math-text";
import { btnDanger, btnPrimary, btnSecondary, card } from "@/components/ui";
import { addQuestionToExam, deleteExam, duplicateExam, updateExamMeta } from "@/app/actions/exams";
import { requireRole } from "@/lib/dal";
import { getExamForEdit } from "@/lib/exams";
import { listQuestions } from "@/lib/questions";
import { LEVEL_LABEL, QUESTION_LEVELS, QUESTION_TYPES, TYPE_LABEL } from "@/lib/question-schemas";

export const metadata = { title: "Soạn đề | Luyện thi THPT" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ExamEditorPage({ params, searchParams }: PageProps<"/teacher/exams/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRole("TEACHER");

  // Chỉ trả về nếu là đề của giáo viên này.
  const exam = await getExamForEdit(user.id, id);
  if (!exam) notFound();

  const filters = {
    q: first(sp.q),
    type: first(sp.type),
    level: first(sp.level),
    topic: first(sp.topic),
    page: Number(first(sp.page)) || 1,
  };
  // Ngân hàng chỉ hiện câu cùng môn với đề và chưa nằm trong đề.
  const bank = exam.locked
    ? null
    : await listQuestions(user.id, { ...filters, subjectId: exam.subject.id, excludeExamId: exam.id });

  const rows: ExamRow[] = exam.questions.map((eq) => ({
    questionId: eq.question.id,
    points: eq.points,
    type: eq.question.type,
    level: eq.question.level,
    topic: eq.question.topic,
    content: eq.question.content,
    hasImage: Boolean(eq.question.imageUrl),
    deleted: eq.question.deletedAt !== null,
  }));

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (k !== "page" && v) params.set(k, String(v));
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return `/teacher/exams/${exam.id}${qs ? `?${qs}` : ""}`;
  };
  const hasFilter = Boolean(filters.q || filters.type || filters.level || filters.topic);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href="/teacher/exams" className="text-sm text-primary hover:underline">
            ← Tất cả đề
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{exam.title}</h1>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{exam.subject.name}</span>
            {exam.locked && (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-800">Đã giao {exam._count.assignments} lần</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href={`/teacher/exams/${exam.id}/preview`} className={btnSecondary}>
            Xem trước
          </Link>
          <Link
            href={`/teacher/assignments/new?examId=${exam.id}`}
            className={exam.questions.length > 0 ? btnPrimary : `${btnPrimary} pointer-events-none opacity-50`}
            aria-disabled={exam.questions.length === 0}
          >
            Giao bài
          </Link>
          <form action={duplicateExam.bind(null, exam.id)}>
            <button type="submit" className={btnSecondary}>
              Nhân bản đề
            </button>
          </form>
          {!exam.locked && (
            <form action={deleteExam.bind(null, exam.id)}>
              <ConfirmButton message="Xóa đề này? Việc này không hoàn tác được." className={btnDanger}>
                Xóa đề
              </ConfirmButton>
            </form>
          )}
        </div>

        {exam.locked && (
          <p role="note" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Đề này đã được giao nên danh sách câu và điểm bị khóa để kết quả các bài đã làm không bị sai.
            Muốn thay đổi, hãy <strong>nhân bản đề</strong> rồi sửa bản sao.
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-label="Câu trong đề" className={card}>
            <h2 className="mb-4 text-lg font-semibold">Câu trong đề</h2>
            <ExamQuestionList examId={exam.id} locked={exam.locked} rows={rows} />
          </section>

          {bank && (
            <section aria-label="Ngân hàng câu hỏi" className={`${card} space-y-4`}>
              <h2 className="text-lg font-semibold">Thêm từ ngân hàng ({exam.subject.name})</h2>

              <form method="get" className="grid gap-3 sm:grid-cols-2" aria-label="Lọc câu hỏi">
                <input name="q" defaultValue={filters.q} placeholder="Tìm trong nội dung..." aria-label="Tìm kiếm" className={inputClass} />
                <input name="topic" defaultValue={filters.topic} placeholder="Chuyên đề" aria-label="Chuyên đề" className={inputClass} />
                <select name="type" defaultValue={filters.type} aria-label="Dạng" className={inputClass}>
                  <option value="">Tất cả dạng</option>
                  {QUESTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABEL[t]}
                    </option>
                  ))}
                </select>
                <select name="level" defaultValue={filters.level} aria-label="Mức độ" className={inputClass}>
                  <option value="">Mọi mức độ</option>
                  {QUESTION_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {LEVEL_LABEL[l]}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className={btnPrimary}>
                    Lọc
                  </button>
                  {hasFilter && (
                    <Link href={`/teacher/exams/${exam.id}`} className={btnSecondary}>
                      Xóa lọc
                    </Link>
                  )}
                </div>
              </form>

              <p className="text-sm text-slate-600">{bank.total} câu có thể thêm</p>

              {bank.items.length === 0 ? (
                <p className="text-slate-600">
                  {hasFilter ? "Không có câu nào khớp bộ lọc." : `Không còn câu ${exam.subject.name} nào để thêm.`}{" "}
                  <Link href="/teacher/questions/new" className="text-primary hover:underline">
                    Soạn câu mới
                  </Link>
                </p>
              ) : (
                <ul className="space-y-3">
                  {bank.items.map((q) => (
                    <li key={q.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-primary">{TYPE_LABEL[q.type]}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{LEVEL_LABEL[q.level]}</span>
                        {q.topic && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{q.topic}</span>}
                      </div>
                      <div className="line-clamp-2">
                        <MathText text={q.content} />
                      </div>
                      <form action={addQuestionToExam.bind(null, exam.id, q.id)} className="mt-2">
                        <button type="submit" className={btnSecondary}>
                          + Thêm vào đề
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}

              {bank.pageCount > 1 && (
                <nav aria-label="Phân trang" className="flex items-center justify-between gap-3">
                  {bank.page > 1 ? (
                    <Link href={pageHref(bank.page - 1)} className={btnSecondary}>
                      ← Trước
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="text-sm text-slate-600">
                    {bank.page} / {bank.pageCount}
                  </span>
                  {bank.page < bank.pageCount ? (
                    <Link href={pageHref(bank.page + 1)} className={btnSecondary}>
                      Sau →
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </section>
          )}
        </div>

        <section aria-label="Thông tin đề" className={card}>
          <h2 className="mb-4 text-lg font-semibold">Thông tin đề</h2>
          <ExamForm
            action={updateExamMeta.bind(null, exam.id)}
            defaults={{ title: exam.title, description: exam.description ?? "" }}
            submitLabel="Lưu thông tin"
          />
        </section>
      </main>
    </>
  );
}
