import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { MathText } from "@/components/math-text";
import { badge, badgeTone, btnPrimary, btnSecondary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { formatVn, toVnInput } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { getAssignmentResults } from "@/lib/gradebook";
import { grantAttempts } from "@/app/actions/attempt-admin";
import { AutoRefresh } from "@/components/auto-refresh";
import { GrantForm } from "@/components/attempt-admin-forms";
import { listGrants } from "@/lib/attempt-admin";
import { LeaderboardCard } from "@/components/leaderboard-card";
import { STATUS_LABEL } from "@/lib/assignment-status";
import { filterPending, formatRemaining, parseShow } from "@/lib/monitor";
import { getLeaderboardForTeacher } from "@/lib/leaderboard-queries";
import { TYPE_LABEL } from "@/lib/question-schemas";

export const metadata = { title: "Kết quả bài giao | Luyện thi THPT" };

const pct = (rate: number) => `${Math.round(rate * 100)}%`;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const STATE_LABEL = { SUBMITTED: "Đã nộp", IN_PROGRESS: "Đang làm", NOT_STARTED: "Chưa làm" } as const;
const STATE_STYLE = {
  SUBMITTED: "bg-green-50 text-green-800",
  IN_PROGRESS: "bg-blue-50 text-blue-800",
  NOT_STARTED: "bg-slate-100 text-slate-700",
} as const;

export default async function AssignmentResultsPage({ params, searchParams }: PageProps<"/teacher/assignments/[id]/results">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRole("TEACHER");

  const tab = first(sp.tab) === "questions" ? "questions" : "scores";
  const sort = first(sp.sort) === "score" ? "score" : "name";
  const show = parseShow(first(sp.show));

  // Chỉ trả về nếu đề của bài giao thuộc giáo viên này.
  // Hai truy vấn độc lập: chạy cùng lúc.
  const [data, leaderboard, grants] = await Promise.all([getAssignmentResults(user.id, id, sort), getLeaderboardForTeacher(user.id, id), listGrants(user.id, id)]);
  if (!data) notFound();

  const { assignment: a, rows, counts, summary, histogram, questions } = data;
  const maxBin = Math.max(1, ...histogram.map((b) => b.count));
  const base = `/teacher/assignments/${a.id}/results`;
  const now = new Date();
  const shownRows = filterPending(rows, show);
  const pendingCount = counts.inProgress + counts.notStarted;
  const scoresHref = (s: "name" | "score", sh: "all" | "pending") => `${base}?sort=${s}${sh === "pending" ? "&show=pending" : ""}`;

  // Dòng "hạn": trạng thái bài và giờ mở/đóng kèm thời gian còn lại.
  const deadlineText = [
    a.openAt && a.openAt > now ? `Mở lúc ${formatVn(a.openAt)} (${formatRemaining(a.openAt, now).replace("còn", "sau")})` : null,
    a.closeAt ? `Đóng lúc ${formatVn(a.closeAt)} (${formatRemaining(a.closeAt, now)})` : "Không tự đóng",
  ]
    .filter(Boolean)
    .join(" · ");

  // Câu sai nhiều nhất: tỉ lệ đúng thấp nhất trong các câu đã có lượt làm.
  const hardest = [...questions]
    .filter((q) => q.stat.totalAttempts > 0)
    .sort((x, y) => x.stat.correctRate - y.stat.correctRate)
    .slice(0, 5);

  const tabClass = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-lg px-4 py-2 font-medium ${active ? "bg-primary text-white" : "border border-slate-300 bg-white hover:bg-slate-50"}`;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href={`/teacher/assignments/${a.id}`} className="text-sm text-primary hover:underline">
            ← Chi tiết bài giao
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{a.title}</h1>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {a.subjectName} · {a.className ? `Lớp ${a.className}` : "Mở cho mọi người có mã"} · {a.questionCount} câu · Mã{" "}
              <span className="font-mono font-semibold tracking-widest">{a.code}</span>
            </p>
            <a href={`/teacher/assignments/${a.id}/export`} download className={btnPrimary}>
              Tải Excel
            </a>
          </div>
        </div>

        <section aria-label="Hạn làm bài" className={`${card} !p-4 flex flex-wrap items-center gap-x-4 gap-y-2`}>
          <span className={`${badge} ${a.status === "OPEN" ? badgeTone.green : badgeTone.slate}`}>{STATUS_LABEL[a.status]}</span>
          <span className="text-sm">{deadlineText}</span>
          <span className="text-sm text-slate-600">Thời gian làm mỗi lượt: {a.durationMin} phút</span>
          {(a.status === "OPEN" || counts.inProgress > 0) && (
            <span className="ml-auto">
              <AutoRefresh />
            </span>
          )}
        </section>

        <section aria-label="Tổng hợp" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {(
            [
              ["Đã nộp", `${counts.submitted}/${counts.total}`],
              ["Đang làm", String(counts.inProgress)],
              ["Chưa làm", String(counts.notStarted)],
              ["Điểm trung bình", summary.average === null ? "—" : formatPoints(summary.average)],
              ["Cao nhất", summary.max === null ? "—" : formatPoints(summary.max)],
              ["Thấp nhất", summary.min === null ? "—" : formatPoints(summary.min)],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className={`${card} !p-4 text-center`}>
              <p className="text-xs text-slate-600">{label}</p>
              <p className="mt-1 text-2xl font-bold">{value}</p>
            </div>
          ))}
        </section>
        <p className="-mt-3 text-xs text-slate-500">
          Điểm trung bình, cao nhất, thấp nhất tính trên điểm cao nhất của mỗi học sinh. Hiện có {counts.submittedAttempts} lượt đã nộp.
        </p>

        {summary.count > 0 && (
          <section aria-label="Phân bố điểm" className={card}>
            <h2 className="mb-3 text-lg font-semibold">Phân bố điểm</h2>
            <ul className="space-y-2">
              {histogram.map((b) => (
                <li key={b.label} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-slate-600">{b.label}</span>
                  <span className="h-6 flex-1 overflow-hidden rounded bg-slate-100">
                    <span className="block h-full rounded bg-primary" style={{ width: `${(b.count / maxBin) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right font-medium">{b.count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {leaderboard && (
          <LeaderboardCard
            board={leaderboard.board}
            title="Bảng xếp hạng"
            note={leaderboard.visible ? "Học sinh đã nộp bài thấy top 10 và hạng của mình." : "Đang ẩn với học sinh."}
          />
        )}

        <nav aria-label="Chế độ xem" className="flex flex-wrap gap-2">
          <Link href={`${base}?sort=${sort}`} className={tabClass(tab === "scores")}>
            Bảng điểm
          </Link>
          <Link href={`${base}?tab=questions`} className={tabClass(tab === "questions")}>
            Thống kê câu hỏi
          </Link>
        </nav>

        {tab === "scores" && (
          <section aria-label="Bảng điểm" className={card}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Bảng điểm</h2>
              <div className="flex gap-2 text-sm">
                <span className="self-center text-slate-600">Sắp xếp:</span>
                <Link href={scoresHref("name", show)} className={`${btnSecondary} min-h-9 py-1 ${sort === "name" ? "ring-2 ring-primary" : ""}`}>
                  Theo tên
                </Link>
                <Link href={scoresHref("score", show)} className={`${btnSecondary} min-h-9 py-1 ${sort === "score" ? "ring-2 ring-primary" : ""}`}>
                  Theo điểm
                </Link>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap gap-2 text-sm" role="group" aria-label="Lọc học sinh">
              <Link href={scoresHref(sort, "all")} className={`${btnSecondary} min-h-9 py-1 ${show === "all" ? "ring-2 ring-primary" : ""}`}>
                Tất cả ({counts.total})
              </Link>
              <Link href={scoresHref(sort, "pending")} className={`${btnSecondary} min-h-9 py-1 ${show === "pending" ? "ring-2 ring-primary" : ""}`}>
                Chưa nộp ({pendingCount})
              </Link>
            </div>

            {shownRows.length === 0 ? (
              <p className="text-slate-600">{show === "pending" ? "Mọi học sinh đã nộp bài." : "Chưa có học sinh nào làm bài."}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-3 font-medium">Học sinh</th>
                      <th className="py-2 pr-3 font-medium">Trạng thái</th>
                      <th className="py-2 pr-3 font-medium">Điểm cao nhất</th>
                      <th className="py-2 font-medium">Các lần làm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shownRows.map((r) => (
                      <tr key={r.student.id} className="align-top">
                        <td className="py-3 pr-3">
                          <span className="flex items-center gap-2">
                            <Avatar name={r.student.name} avatarUrl={r.student.avatarUrl} size="sm" />
                            <span>
                              <span className="block font-medium">{r.student.name}</span>
                              <span className="block text-xs text-slate-500">{r.student.email}</span>
                            </span>
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`${badge} ${STATE_STYLE[r.state]}`}>{STATE_LABEL[r.state]}</span>
                        </td>
                        <td className="py-3 pr-3 text-lg font-bold">{r.best === null ? "—" : formatPoints(r.best)}</td>
                        <td className="py-3">
                          {grants.get(r.student.id) && (
                            <p className="mb-1 text-xs text-slate-600">
                              Đã cấp riêng: +{grants.get(r.student.id)!.extraAttempts} lượt
                              {grants.get(r.student.id)!.closeAt && ` · đóng riêng ${formatVn(grants.get(r.student.id)!.closeAt!)}`}
                            </p>
                          )}
                          {r.attempts.length === 0 ? (
                            <span className="text-slate-500">Chưa làm{a.closeAt ? ` · hạn ${formatVn(a.closeAt)}` : ""}</span>
                          ) : (
                            <ul className="space-y-1">
                              {r.attempts.map((t) => (
                                <li key={t.id}>
                                  <span className="font-medium">Lần {t.attemptNo}:</span>{" "}
                                  {t.status === "VOIDED" ? (
                                    <span className="text-red-700">
                                      đã hủy{t.voidReason ? ` (${t.voidReason})` : ""}
                                    </span>
                                  ) : t.status === "SUBMITTED" ? (
                                    <>
                                      {t.score === null ? "—" : formatPoints(t.score)} điểm · {t.minutes} phút
                                      {t.submittedAt && <span className="text-slate-500"> · {formatVn(t.submittedAt)}</span>}
                                    </>
                                  ) : (
                                    <span className="text-blue-700">
                                      đang làm · {t.answered ?? 0}/{a.questionCount} câu · {formatRemaining(t.deadlineAt, now)}
                                    </span>
                                  )}
                                  {t.tabLeaveCount > 0 && (
                                    <span className={t.tabLeaveCount >= 3 ? " font-medium text-amber-700" : " text-slate-500"}>
                                      {" "}
                                      · rời tab {t.tabLeaveCount} lần
                                    </span>
                                  )}{" "}
                                  <Link href={`/teacher/assignments/${a.id}/attempts/${t.id}`} className="text-primary hover:underline">
                                    Xem bài
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                          <GrantForm
                            action={grantAttempts.bind(null, a.id)}
                            studentId={r.student.id}
                            studentName={r.student.name}
                            defaults={{
                              extraAttempts: grants.get(r.student.id)?.extraAttempts ?? 0,
                              closeAt: grants.get(r.student.id)?.closeAt ? toVnInput(grants.get(r.student.id)!.closeAt!) : "",
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Số lần rời tab chỉ để tham khảo: học sinh chuyển tab có thể vì lý do chính đáng (ví dụ mất mạng, tin nhắn).
            </p>
          </section>
        )}

        {tab === "questions" && (
          <div className="space-y-6">
            {counts.submittedAttempts === 0 ? (
              <p className={`${card} text-slate-600`}>Chưa có lượt nào được nộp nên chưa có thống kê.</p>
            ) : (
              <>
                {hardest.length > 0 && (
                  <section aria-label="Câu sai nhiều nhất" className={card}>
                    <h2 className="mb-3 text-lg font-semibold">Câu học sinh làm sai nhiều nhất</h2>
                    <ol className="space-y-2">
                      {hardest.map((q) => (
                        <li key={q.id} className="flex items-start gap-3">
                          <span className={`${badge} ${badgeTone.solid}`}>Câu {q.position}</span>
                          <span className="line-clamp-2 flex-1">
                            <MathText text={q.content} />
                          </span>
                          <span className="font-semibold text-red-700">{pct(q.stat.correctRate)} đúng</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {questions.map((q) => (
                  <section key={q.id} aria-label={`Câu ${q.position}`} className={`${card} space-y-3`}>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`${badge} ${badgeTone.solid}`}>Câu {q.position}</span>
                      <span className={`${badge} ${badgeTone.blue}`}>{TYPE_LABEL[q.type]}</span>
                      <span className={`${badge} ${badgeTone.slate}`}>{formatPoints(q.points)} điểm</span>
                      <span className="ml-auto text-sm font-semibold">{pct(q.stat.correctRate)} đúng hoàn toàn</span>
                    </div>
                    <div className="line-clamp-3">
                      <MathText text={q.content} />
                    </div>

                    <p className="text-sm text-slate-600">
                      Đúng {q.stat.correct} · Một phần {q.stat.partial} · Sai {q.stat.wrong} · Chưa làm {q.stat.unanswered} (trên {q.stat.totalAttempts} lượt)
                    </p>

                    {q.type === "SINGLE_CHOICE" && (
                      <ul className="space-y-1.5">
                        {q.stat.optionCounts.map((o) => (
                          <li key={o.label} className="flex items-center gap-3 text-sm">
                            <span className={`w-6 font-semibold ${o.isCorrect ? "text-green-700" : ""}`}>{o.label}.</span>
                            <span className="h-4 flex-1 overflow-hidden rounded bg-slate-100">
                              <span
                                className={`block h-full rounded ${o.isCorrect ? "bg-green-500" : "bg-slate-400"}`}
                                style={{ width: `${q.stat.totalAttempts > 0 ? (o.count / q.stat.totalAttempts) * 100 : 0}%` }}
                              />
                            </span>
                            <span className="w-24 text-right">
                              {o.count} lượt{o.isCorrect && <span className="text-green-700"> ✓</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {q.type === "TRUE_FALSE" && (
                      <ul className="space-y-1 text-sm">
                        {q.stat.statementRates.map((s) => (
                          <li key={s.label} className="flex gap-2">
                            <span className="font-semibold">{s.label})</span>
                            <span className="flex-1">{s.content}</span>
                            <span className={s.rightRate < 0.5 ? "font-medium text-red-700" : "text-slate-700"}>{pct(s.rightRate)} trả lời đúng ý này</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {q.type === "SHORT_ANSWER" && q.stat.commonWrong.length > 0 && (
                      <p className="text-sm">
                        <span className="text-slate-600">Đáp án sai hay gặp: </span>
                        {q.stat.commonWrong.map((w, i) => (
                          <span key={w.text}>
                            {i > 0 && ", "}
                            <span className="font-medium">{w.text.replace(".", ",")}</span> ({w.count} lượt)
                          </span>
                        ))}
                      </p>
                    )}
                  </section>
                ))}
              </>
            )}
          </div>
        )}
      </main>
    </>
  );
}
