import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { StartAttemptForm } from "@/components/start-attempt-form";
import { btnSecondary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { formatPoints } from "@/lib/format";
import { getPracticeCatalog } from "@/lib/practice";

export const metadata = { title: "Kho đề luyện tập | Luyện thi THPT" };

export default async function PracticePage({ searchParams }: PageProps<"/student/practice">) {
  const user = await requireRole("STUDENT");
  const { mon } = await searchParams;
  const catalog = await getPracticeCatalog(user.id, typeof mon === "string" ? mon : undefined);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold">Kho đề luyện tập</h1>
          <p className="text-sm text-slate-600">
            Đề có sẵn theo môn và chủ đề. Làm bao nhiêu lần tùy thích, nộp xong xem được đáp án và lời giải.
          </p>
        </div>

        {catalog.subjects.length === 0 ? (
          <p className={`${card} text-slate-600`}>Chưa có đề luyện tập.</p>
        ) : (
          <>
            <nav aria-label="Chọn môn" className="flex flex-wrap gap-2">
              {catalog.subjects.map((s) => {
                const active = s.id === catalog.selectedSubjectId;
                return (
                  <Link
                    key={s.id}
                    href={`/student/practice?mon=${encodeURIComponent(s.id)}`}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium ring-1 ${
                      active ? "bg-primary text-white ring-primary" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {s.name}
                    <span className={`ml-1.5 text-xs ${active ? "text-white/80" : "text-slate-500"}`}>({s.examCount})</span>
                  </Link>
                );
              })}
            </nav>

            {catalog.topics.map((group) => (
              <section key={group.topic} aria-label={group.topic} className="space-y-3">
                <h2 className="text-lg font-semibold">{group.topic}</h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {group.exams.map((e) => (
                    <li key={e.assignmentId} className={`${card} flex flex-col gap-3`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-semibold">{e.title}</h3>
                        {!e.isActive && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">Đang tạm đóng</span>}
                      </div>
                      <p className="text-sm text-slate-600">
                        {e.questionCount} câu · {e.durationMin} phút
                      </p>
                      <p className="text-sm text-slate-600">
                        {e.attemptsUsed === 0 ? (
                          "Chưa làm"
                        ) : (
                          <>
                            Đã làm {e.attemptsUsed} lần
                            {e.bestScore !== null && (
                              <>
                                {" · "}Cao nhất <span className="font-semibold text-primary">{formatPoints(e.bestScore)}</span>/10
                              </>
                            )}
                          </>
                        )}
                      </p>
                      <div className="mt-auto">
                        {e.inProgress ? (
                          // Đóng thủ công không cắt ngang lượt đang làm dở (giống bài giao thường).
                          <StartAttemptForm assignmentId={e.assignmentId} label="Làm tiếp" />
                        ) : !e.isActive ? (
                          <p className="text-sm text-slate-600">Đề đang tạm đóng, chưa làm hay luyện thêm được.</p>
                        ) : e.attemptsLeft > 0 ? (
                          <StartAttemptForm assignmentId={e.assignmentId} label={e.attemptsUsed > 0 ? "Làm lại" : "Làm bài"} />
                        ) : (
                          <p className="text-sm text-slate-600">Đã hết lượt làm đề này.</p>
                        )}
                      </div>
                      {e.canLearn || e.learn ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
                          {e.canLearn && (
                            <Link href={`/student/practice/${e.assignmentId}/learn`} className={btnSecondary}>
                              {e.learn && e.learn.answered < e.questionCount ? "Luyện tiếp" : "Luyện từng câu"}
                            </Link>
                          )}
                          {e.learn && (
                            <span className="text-sm text-slate-600">
                              Đã luyện {e.learn.answered}/{e.questionCount} · đúng {Math.round((e.learn.correct / e.learn.answered) * 100)}%
                            </span>
                          )}
                        </div>
                      ) : (
                        e.isActive && <p className="text-xs text-slate-500">Làm bài một lần để mở chế độ luyện từng câu.</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </>
  );
}
