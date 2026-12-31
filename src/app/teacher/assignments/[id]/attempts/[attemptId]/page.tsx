import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { extendAttempt, voidAttemptAction } from "@/app/actions/attempt-admin";
import { AutoRefresh } from "@/components/auto-refresh";
import { ExtendForm, VoidForm } from "@/components/attempt-admin-forms";
import { isExpired } from "@/lib/attempt-rules";
import { ReviewItemView } from "@/components/review-item";
import { badge, badgeTone, btnSecondary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { getTeacherAttemptDetail } from "@/lib/attempt-detail";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { formatRemaining } from "@/lib/monitor";

export const metadata = { title: "Bài làm của học sinh | Luyện thi THPT" };

export default async function TeacherAttemptPage({ params }: PageProps<"/teacher/assignments/[id]/attempts/[attemptId]">) {
  const { id, attemptId } = await params;
  const user = await requireRole("TEACHER");

  // Chỉ trả về nếu đề của bài giao thuộc giáo viên này và lượt làm thuộc đúng bài giao đó.
  const data = await getTeacherAttemptDetail(user.id, id, attemptId);
  if (!data) notFound();
  const { student, attempt, items, siblings } = data;
  const live = attempt.status === "IN_PROGRESS";
  const voided = attempt.status === "VOIDED";
  const now = new Date();

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href={`/teacher/assignments/${id}/results`} className="text-sm text-primary hover:underline">
            ← Kết quả bài giao
          </Link>
          <h1 className="mt-2 flex items-center gap-3 text-2xl font-bold">
            <Avatar name={student.name} avatarUrl={student.avatarUrl} />
            {student.name}
          </h1>
          <p className="text-sm text-slate-600">
            {student.email} · {data.title}
            {data.className ? ` · Lớp ${data.className}` : ""}
          </p>
        </div>

        <section aria-label="Thông tin lượt làm" className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Lần làm {attempt.attemptNo}</span>
            <span className={`${badge} ${voided ? badgeTone.red : live ? badgeTone.blue : badgeTone.green}`}>{voided ? "Đã hủy" : live ? "Đang làm" : "Đã nộp"}</span>
            {live && <span className="text-sm text-slate-600">{formatRemaining(attempt.deadlineAt, now)}</span>}
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-600">Điểm</dt>
              <dd className="text-lg font-bold">{voided ? "Không tính điểm" : live ? "Chưa chốt" : `${formatPoints(attempt.score ?? 0)} / 10`}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Đã trả lời</dt>
              <dd className="text-lg font-bold">
                {data.answered}/{data.total} câu
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Bắt đầu</dt>
              <dd>{formatVn(attempt.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-600">{attempt.submittedAt ? "Nộp lúc" : "Hạn nộp"}</dt>
              <dd>{formatVn(attempt.submittedAt ?? attempt.deadlineAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Số lần rời tab</dt>
              <dd className={attempt.tabLeaveCount >= 3 ? "font-medium text-amber-700" : ""}>{attempt.tabLeaveCount}</dd>
            </div>
          </dl>
          {siblings.length > 1 && (
            <p className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-600">Các lần làm của em này:</span>
              {siblings.map((s) =>
                s.id === attempt.id ? (
                  <span key={s.id} className={`${badge} ${badgeTone.solid}`}>
                    Lần {s.attemptNo}
                  </span>
                ) : (
                  <Link key={s.id} href={`/teacher/assignments/${id}/attempts/${s.id}`} className={`${btnSecondary} min-h-9 py-1`}>
                    Lần {s.attemptNo}
                  </Link>
                ),
              )}
            </p>
          )}
          {live && (
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-1 text-sm text-slate-600">Học sinh còn đang làm: điểm từng câu là điểm tạm, có thể thay đổi đến lúc nộp.</p>
              <AutoRefresh />
            </div>
          )}
        </section>

        {voided && (
          <p role="status" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            Lượt này đã bị hủy{attempt.voidedAt ? ` lúc ${formatVn(attempt.voidedAt)}` : ""}. Lý do: {attempt.voidReason ?? "—"}. Điểm từng câu bên dưới chỉ để tham khảo, không được tính.
          </p>
        )}

        {!voided && (
          <section aria-label="Thao tác của giáo viên" className={`${card} space-y-5`}>
            <h2 className="text-lg font-semibold">Thao tác</h2>
            {live && !isExpired(attempt.deadlineAt, now) && <ExtendForm action={extendAttempt.bind(null, id, attempt.id)} />}
            <VoidForm action={voidAttemptAction.bind(null, id, attempt.id)} />
          </section>
        )}

        {items.map((item, i) => (
          <div key={item.questionId} className={card}>
            <ReviewItemView index={i + 1} item={item} audience="teacher" />
          </div>
        ))}

        <Link href={`/teacher/assignments/${id}/results`} className={btnSecondary}>
          Về kết quả bài giao
        </Link>
      </main>
    </>
  );
}
