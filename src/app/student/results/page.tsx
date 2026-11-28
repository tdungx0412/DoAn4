import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { listStudentHistory } from "@/lib/results";

export const metadata = { title: "Lịch sử làm bài | Luyện thi THPT" };

export default async function StudentResultsPage() {
  const user = await requireRole("STUDENT");
  const history = await listStudentHistory(user.id);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Lịch sử làm bài</h1>

        {history.length === 0 ? (
          <p className={`${card} text-slate-600`}>
            Bạn chưa nộp bài nào. Hãy{" "}
            <Link href="/join" className="text-primary hover:underline">
              nhập mã bài
            </Link>{" "}
            hoặc vào lớp của bạn để bắt đầu.
          </p>
        ) : (
          <ul className="space-y-3">
            {history.map((a) => (
              <li key={a.id}>
                <Link href={`/student/attempt/${a.id}/result`} className={`${card} flex flex-wrap items-center justify-between gap-3 hover:ring-primary`}>
                  <span>
                    <span className="block font-semibold">{a.assignment.exam.title}</span>
                    <span className="block text-sm text-slate-600">
                      {a.assignment.class ? `Lớp ${a.assignment.class.name} · ` : ""}Lần {a.attemptNo}
                      {a.submittedAt && ` · ${formatVn(a.submittedAt)}`}
                    </span>
                  </span>
                  <span className="text-2xl font-bold text-primary">
                    {a.score === null ? "—" : formatPoints(a.score)}
                    <span className="text-sm font-medium text-slate-500"> /10</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
