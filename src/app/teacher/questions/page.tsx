import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { ConfirmButton } from "@/components/confirm-button";
import { inputClass } from "@/components/field";
import { MathText } from "@/components/math-text";
import { btnDanger, btnPrimary, btnSecondary, card } from "@/components/ui";
import { deleteQuestion, duplicateQuestion } from "@/app/actions/questions";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { listQuestions } from "@/lib/questions";
import {
  LEVEL_LABEL,
  QUESTION_LEVELS,
  QUESTION_TYPES,
  TYPE_LABEL,
} from "@/lib/question-schemas";

export const metadata = { title: "Ngân hàng câu hỏi | Luyện thi THPT" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function QuestionsPage({ searchParams }: PageProps<"/teacher/questions">) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    subjectId: first(sp.subjectId),
    type: first(sp.type),
    level: first(sp.level),
    topic: first(sp.topic),
    page: Number(first(sp.page)) || 1,
  };

  const [subjects, result] = await Promise.all([listSubjects(), listQuestions(user.id, filters)]);

  // Giữ nguyên bộ lọc khi chuyển trang.
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (k !== "page" && v) params.set(k, String(v));
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/teacher/questions?${qs}` : "/teacher/questions";
  };
  const hasFilter = Boolean(filters.q || filters.subjectId || filters.type || filters.level || filters.topic);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Ngân hàng câu hỏi</h1>
          <div className="flex flex-wrap gap-2">
            <Link href="/teacher/questions/import" className={btnSecondary}>
              Nhập từ Excel
            </Link>
            <Link href="/teacher/questions/new" className={btnPrimary}>
              + Soạn câu hỏi
            </Link>
          </div>
        </div>

        <form method="get" className={`${card} grid gap-3 sm:grid-cols-2 lg:grid-cols-3`} aria-label="Bộ lọc">
          <input name="q" defaultValue={filters.q} placeholder="Tìm trong nội dung..." aria-label="Tìm kiếm" className={inputClass} />
          <input name="topic" defaultValue={filters.topic} placeholder="Chuyên đề" aria-label="Chuyên đề" className={inputClass} />
          <select name="subjectId" defaultValue={filters.subjectId} aria-label="Môn" className={inputClass}>
            <option value="">Tất cả môn</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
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
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>
              Lọc
            </button>
            {hasFilter && (
              <Link href="/teacher/questions" className={btnSecondary}>
                Xóa lọc
              </Link>
            )}
          </div>
        </form>

        <p className="text-sm text-slate-600">
          {result.total} câu hỏi{hasFilter ? " phù hợp" : ""}
        </p>

        {result.items.length === 0 ? (
          <p className={`${card} text-slate-600`}>
            {hasFilter ? "Không có câu hỏi nào khớp bộ lọc." : "Bạn chưa có câu hỏi nào. Hãy soạn câu đầu tiên."}
          </p>
        ) : (
          <ul className="space-y-3">
            {result.items.map((q) => (
              <li key={q.id} className={card}>
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-primary">{TYPE_LABEL[q.type]}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{q.subject.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{LEVEL_LABEL[q.level]}</span>
                  {q.topic && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">{q.topic}</span>}
                  {q.imageUrl && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">Có ảnh</span>}
                </div>
                <div className="line-clamp-3">
                  <MathText text={q.content} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/teacher/questions/${q.id}/edit`} className={btnSecondary}>
                    Sửa
                  </Link>
                  <form action={duplicateQuestion.bind(null, q.id)}>
                    <button type="submit" className={btnSecondary}>
                      Nhân bản
                    </button>
                  </form>
                  <form action={deleteQuestion.bind(null, q.id)}>
                    <ConfirmButton message="Xóa câu hỏi này khỏi ngân hàng?" className={btnDanger}>
                      Xóa
                    </ConfirmButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}

        {result.pageCount > 1 && (
          <nav aria-label="Phân trang" className="flex items-center justify-between gap-3">
            {result.page > 1 ? (
              <Link href={pageHref(result.page - 1)} className={btnSecondary}>
                ← Trang trước
              </Link>
            ) : (
              <span />
            )}
            <span className="text-sm text-slate-600">
              Trang {result.page} / {result.pageCount}
            </span>
            {result.page < result.pageCount ? (
              <Link href={pageHref(result.page + 1)} className={btnSecondary}>
                Trang sau →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </main>
    </>
  );
}
