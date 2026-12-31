import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { StartAttemptForm } from "@/components/start-attempt-form";
import { badge, btnPrimary, btnSecondary, card } from "@/components/ui";
import { getStudentClassDetail } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { STUDENT_STATE_LABEL, studentAssignmentState, type StudentAssignmentState } from "@/lib/student-assignment";

export const metadata = { title: "Bài trong lớp | Luyện thi THPT" };

const STATE_STYLE: Record<StudentAssignmentState, string> = {
  IN_PROGRESS: "bg-blue-50 text-blue-800",
  DONE: "bg-green-50 text-green-800",
  DONE_CAN_RETRY: "bg-green-50 text-green-800",
  TODO: "bg-amber-50 text-amber-800",
  SCHEDULED: "bg-slate-100 text-slate-700",
  OVERDUE: "bg-red-50 text-red-800",
  PAUSED: "bg-slate-100 text-slate-700",
};

export default async function StudentClassPage({ params }: PageProps<"/student/classes/[id]">) {
  const { id } = await params;
  const user = await requireRole("STUDENT");
  const now = new Date();

  // Chỉ thành viên đã được duyệt mới xem được; người khác nhận 404.
  const detail = await getStudentClassDetail(user.id, id, now);
  if (!detail) notFound();
  const { class: cls, assignments } = detail;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href="/student/classes" className="text-sm text-primary hover:underline">
            ← Lớp của tôi
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{cls.name}</h1>
          <p className="text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5 align-middle">
              <Avatar name={cls.teacher.name} avatarUrl={cls.teacher.avatarUrl} size="xs" />
              GV {cls.teacher.name}
            </span>
            {[cls.subject?.name, cls.schoolYear].filter(Boolean).length > 0 && " · " + [cls.subject?.name, cls.schoolYear].filter(Boolean).join(" · ")}
          </p>
        </div>

        {assignments.length === 0 ? (
          <p className={`${card} text-slate-600`}>Giáo viên chưa giao bài nào cho lớp này.</p>
        ) : (
          <ul className="space-y-4">
            {assignments.map((a) => {
              const state = studentAssignmentState(a, a.attempts, now);
              const resumable = a.attempts.find((t) => t.status === "IN_PROGRESS" && now < t.deadlineAt);
              const finished = a.attempts.filter((t) => t.status === "SUBMITTED");
              const voidedCount = a.attempts.filter((t) => t.status === "VOIDED").length;

              return (
                <li key={a.id} className={`${card} space-y-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold">{a.exam.title}</h2>
                    <span className={`${badge} ${STATE_STYLE[state]}`}>
                      {STUDENT_STATE_LABEL[state]}
                    </span>
                  </div>

                  <p className="text-sm text-slate-600">
                    {a.exam._count.questions} câu · {a.durationMin} phút · tối đa {a.maxAttempts} lần
                    {a.closeAt && ` · Đóng lúc ${formatVn(a.closeAt)}`}
                    {state === "SCHEDULED" && a.openAt && ` · Mở lúc ${formatVn(a.openAt)}`}
                  </p>

                  {voidedCount > 0 && (
                    <p className="text-sm text-red-700">
                      {voidedCount} lượt làm đã bị giáo viên hủy (không tính điểm, vẫn tính là đã dùng lượt). Cần làm lại thì hỏi giáo viên.
                    </p>
                  )}

                  {finished.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {finished.map((t) => (
                        <li key={t.id}>
                          <Link href={`/student/attempt/${t.id}/result`} className={`${btnSecondary} min-h-9 py-1 text-sm`}>
                            Lần {t.attemptNo}: {t.score === null ? "—" : formatPoints(t.score)} điểm
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-start gap-3">
                    {state === "IN_PROGRESS" && resumable && (
                      <Link href={`/student/attempt/${resumable.id}`} className={btnPrimary}>
                        Làm tiếp bài đang dở
                      </Link>
                    )}
                    {state === "TODO" && <StartAttemptForm assignmentId={a.id} label="Bắt đầu làm bài" />}
                    {state === "DONE_CAN_RETRY" && <StartAttemptForm assignmentId={a.id} label="Làm lại" />}
                    {state === "OVERDUE" && <p className="text-sm text-red-700">Bài đã đóng, bạn chưa làm bài này.</p>}
                    {state === "PAUSED" && <p className="text-sm text-slate-600">Giáo viên đang tạm đóng bài này.</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
