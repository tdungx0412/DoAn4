import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { getTeacherDashboard } from "@/lib/dashboard";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { describeTimeLeft, formatPoints } from "@/lib/format";

export const metadata = { title: "Tổng quan | Luyện thi THPT" };

export default async function TeacherHome() {
  const user = await requireRole("TEACHER");
  const now = new Date();
  const d = await getTeacherDashboard(user.id, now);

  const stats: [string, number, string][] = [
    ["Lớp đang dạy", d.counts.classes, "/teacher/classes"],
    ["Câu hỏi", d.counts.questions, "/teacher/questions"],
    ["Đề thi", d.counts.exams, "/teacher/exams"],
    ["Bài đang mở", d.counts.openAssignments, "/teacher/assignments"],
  ];
  const isNew = d.counts.classes + d.counts.questions + d.counts.exams === 0;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Xin chào, {user.name}</h1>

        {isNew && (
          <section aria-label="Bắt đầu" className={`${card} space-y-3`}>
            <h2 className="text-lg font-semibold">Bắt đầu nhanh</h2>
            <ol className="list-inside list-decimal space-y-1 text-slate-700">
              <li>Tạo lớp và gửi mã lớp cho học sinh.</li>
              <li>Soạn câu hỏi vào ngân hàng câu hỏi.</li>
              <li>Ghép câu hỏi thành đề thi.</li>
              <li>Giao bài cho lớp và xem kết quả.</li>
            </ol>
            <Link href="/teacher/classes" className={btnPrimary}>
              Tạo lớp đầu tiên
            </Link>
          </section>
        )}

        <section aria-label="Thống kê nhanh" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([label, value, href]) => (
            <Link key={label} href={href} className={`${card} !p-4 text-center hover:ring-primary`}>
              <span className="block text-3xl font-bold text-primary">{value}</span>
              <span className="block text-sm text-slate-600">{label}</span>
            </Link>
          ))}
        </section>

        {d.pendingByClass.length > 0 && (
          <section aria-label="Cần xử lý" className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
            <h2 className="mb-2 text-lg font-semibold text-amber-900">Học sinh chờ duyệt vào lớp</h2>
            <ul className="space-y-2">
              {d.pendingByClass.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Lớp <strong>{c.name}</strong>: {c.count} học sinh đang chờ
                  </span>
                  <Link href={`/teacher/classes/${c.id}`} className={btnSecondary}>
                    Duyệt ngay
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-label="Bài đang mở" className={`${card} min-w-0`}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Bài đang mở</h2>
              <Link href="/teacher/assignments/new" className="text-sm text-primary hover:underline">
                + Giao bài mới
              </Link>
            </div>
            {d.openAssignments.length === 0 ? (
              <p className="text-slate-600">Hiện không có bài nào đang mở.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.openAssignments.map((a) => (
                  <li key={a.id} className="py-3">
                    <Link href={`/teacher/assignments/${a.id}/results`} className="font-medium text-primary hover:underline">
                      {a.title}
                    </Link>
                    <p className="text-sm text-slate-600">
                      {a.className ? `Lớp ${a.className}` : "Mở cho mọi người có mã"} · {a.submittedStudents}
                      {a.classSize !== null ? `/${a.classSize}` : ""} học sinh đã nộp
                      {a.closeAt && ` · đóng sau ${describeTimeLeft(a.closeAt.getTime() - now.getTime())}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Bài nộp gần đây" className={`${card} min-w-0`}>
            <h2 className="mb-3 text-lg font-semibold">Bài nộp gần đây</h2>
            {d.recent.length === 0 ? (
              <p className="text-slate-600">Chưa có học sinh nào nộp bài.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.recent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.student.name}</span>
                      <Link href={`/teacher/assignments/${r.assignment.id}/results`} className="block truncate text-sm text-slate-600 hover:underline">
                        {r.assignment.exam.title}
                        {r.submittedAt && ` · ${formatVn(r.submittedAt)}`}
                      </Link>
                    </span>
                    <span className="shrink-0 text-xl font-bold text-primary">{r.score === null ? "—" : formatPoints(r.score)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-label="Lối tắt" className="flex flex-wrap gap-3">
          <Link href="/teacher/questions/new" className={btnSecondary}>
            + Soạn câu hỏi
          </Link>
          <Link href="/teacher/exams" className={btnSecondary}>
            + Tạo đề thi
          </Link>
          <Link href="/teacher/classes" className={btnSecondary}>
            + Tạo lớp
          </Link>
        </section>
      </main>
    </>
  );
}
