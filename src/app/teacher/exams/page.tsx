import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { ExamForm } from "@/components/exam-form";
import { card } from "@/components/ui";
import { createExam } from "@/app/actions/exams";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { listExams } from "@/lib/exams";
import { formatPoints } from "@/lib/format";

export const metadata = { title: "Đề thi | Luyện thi THPT" };

export default async function ExamsPage() {
  const user = await requireRole("TEACHER");
  const [exams, subjects] = await Promise.all([listExams(user.id), listSubjects()]);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Đề thi của tôi</h1>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-label="Danh sách đề" className="space-y-3">
            {exams.length === 0 ? (
              <p className={`${card} text-slate-600`}>Bạn chưa có đề nào. Hãy tạo đề đầu tiên ở bên cạnh rồi chọn câu từ ngân hàng câu hỏi.</p>
            ) : (
              exams.map((e) => (
                <Link key={e.id} href={`/teacher/exams/${e.id}`} className={`${card} block hover:ring-primary`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-semibold">{e.title}</span>
                    {e.assignmentCount > 0 && (
                      <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-800">
                        Đã giao {e.assignmentCount} lần
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {e.subjectName} · {e.questionCount} câu · {formatPoints(e.totalPoints)} điểm
                  </p>
                </Link>
              ))
            )}
          </section>

          <section aria-label="Tạo đề mới" className={card}>
            <h2 className="mb-4 text-lg font-semibold">Tạo đề mới</h2>
            <ExamForm action={createExam} subjects={subjects} submitLabel="Tạo đề" />
          </section>
        </div>
      </main>
    </>
  );
}
