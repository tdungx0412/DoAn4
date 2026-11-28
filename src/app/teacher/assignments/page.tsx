import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { btnPrimary, card } from "@/components/ui";
import { listAssignments } from "@/lib/assignments";
import { assignmentStatus, STATUS_LABEL, type AssignmentStatus } from "@/lib/assignment-status";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";

export const metadata = { title: "Bài giao | Luyện thi THPT" };

const STATUS_STYLE: Record<AssignmentStatus, string> = {
  OPEN: "bg-green-50 text-green-800",
  SCHEDULED: "bg-blue-50 text-blue-800",
  CLOSED: "bg-slate-100 text-slate-700",
  PAUSED: "bg-amber-50 text-amber-800",
};

export default async function AssignmentsPage() {
  const user = await requireRole("TEACHER");
  const assignments = await listAssignments(user.id);
  const now = new Date();

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Bài giao</h1>
          <Link href="/teacher/assignments/new" className={btnPrimary}>
            + Giao bài mới
          </Link>
        </div>

        {assignments.length === 0 ? (
          <p className={`${card} text-slate-600`}>
            Bạn chưa giao bài nào. Hãy soạn đề rồi bấm &quot;Giao bài&quot;.
          </p>
        ) : (
          <ul className="space-y-3">
            {assignments.map((a) => {
              const status = assignmentStatus(a, now);
              return (
                <li key={a.id}>
                  <Link href={`/teacher/assignments/${a.id}`} className={`${card} block hover:ring-primary`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-lg font-semibold">{a.exam.title}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>
                        {STATUS_LABEL[status]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      {a.exam.subject.name} · {a.class ? `Lớp ${a.class.name}` : "Mở cho mọi người có mã"} · {a.durationMin} phút
                    </p>
                    <p className="mt-2 text-sm">
                      Mã <span className="font-mono font-semibold tracking-widest">{a.code}</span>
                      {a.closeAt && <span className="text-slate-600"> · Đóng lúc {formatVn(a.closeAt)}</span>}
                      <span className="text-slate-600"> · {a._count.attempts} lượt làm</span>
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
