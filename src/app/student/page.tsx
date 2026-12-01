import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { getStudentDashboard } from "@/lib/dashboard";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { describeTimeLeft, formatPoints } from "@/lib/format";
import { countPracticeExams } from "@/lib/practice";

export const metadata = { title: "Tổng quan | Luyện thi THPT" };

export default async function StudentHome() {
  const user = await requireRole("STUDENT");
  const now = new Date();
  const [d, practice] = await Promise.all([getStudentDashboard(user.id, now), countPracticeExams()]);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Xin chào, {user.name}</h1>

        {d.inProgress.length > 0 && (
          <section aria-label="Đang làm dở" className="rounded-2xl bg-blue-50 p-5 ring-1 ring-blue-200">
            <h2 className="mb-2 text-lg font-semibold text-blue-900">Bài đang làm dở</h2>
            <ul className="space-y-3">
              {d.inProgress.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3">
                  <span>
                    <span className="block font-medium">{a.assignment.exam.title}</span>
                    <span className="block text-sm text-blue-900">
                      Còn {describeTimeLeft(a.deadlineAt.getTime() - now.getTime())}
                      {a.assignment.class ? ` · Lớp ${a.assignment.class.name}` : ""}
                    </span>
                  </span>
                  <Link href={`/student/attempt/${a.id}`} className={btnPrimary}>
                    Làm tiếp
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {practice.exams > 0 && (
          <section aria-label="Kho đề luyện tập" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
            <div>
              <h2 className="text-lg font-semibold text-emerald-900">Kho đề luyện tập</h2>
              <p className="text-sm text-emerald-900">
                {practice.exams} đề có sẵn theo {practice.subjects} môn, làm ngay không cần mã.
              </p>
            </div>
            <Link href="/student/practice" className={btnPrimary}>
              Vào luyện tập
            </Link>
          </section>
        )}

        <section aria-label="Vào bài" className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-lg font-semibold">Có mã bài từ giáo viên?</h2>
            <p className="text-sm text-slate-600">Nhập mã để vào làm bài ngay.</p>
          </div>
          <Link href="/join" className={btnPrimary}>
            Nhập mã bài
          </Link>
        </section>

        {d.pendingClasses > 0 && (
          <p role="note" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Bạn có {d.pendingClasses} yêu cầu vào lớp đang chờ giáo viên duyệt.
          </p>
        )}

        <section aria-label="Bài cần làm" className={card}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Bài cần làm{d.todoTotal > 0 ? ` (${d.todoTotal})` : ""}</h2>
            <Link href="/student/classes" className="text-sm text-primary hover:underline">
              Lớp của tôi
            </Link>
          </div>
          {!d.hasClass ? (
            <p className="text-slate-600">
              Bạn chưa vào lớp nào.{" "}
              <Link href="/student/classes" className="text-primary hover:underline">
                Nhập mã lớp
              </Link>{" "}
              để thấy các bài giáo viên giao.
            </p>
          ) : d.todo.length === 0 ? (
            <p className="text-slate-600">Bạn đã làm hết các bài đang mở. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.todo.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block font-medium">{a.title}</span>
                    <span className="block text-sm text-slate-600">
                      Lớp {a.className} · {a.durationMin} phút
                      {a.closeAt && ` · đóng sau ${describeTimeLeft(a.closeAt.getTime() - now.getTime())}`}
                    </span>
                  </span>
                  <Link href={`/student/classes/${a.classId}`} className={btnSecondary}>
                    Vào làm
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Kết quả gần đây" className={card}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Kết quả gần đây</h2>
            <Link href="/student/results" className="text-sm text-primary hover:underline">
              Xem tất cả
            </Link>
          </div>
          {d.recent.length === 0 ? (
            <p className="text-slate-600">Bạn chưa nộp bài nào.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/student/attempt/${r.id}/result`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.assignment.exam.title}</span>
                      {r.submittedAt && <span className="block text-sm text-slate-600">{formatVn(r.submittedAt)}</span>}
                    </span>
                    <span className="shrink-0 text-xl font-bold text-primary">
                      {r.score === null ? "—" : formatPoints(r.score)}
                      <span className="text-sm font-medium text-slate-500"> /10</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
