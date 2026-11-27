import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { StartAttemptForm } from "@/components/start-attempt-form";
import { btnSecondary, card } from "@/components/ui";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { getAttemptResult } from "@/lib/attempts";

export const metadata = { title: "Kết quả | Luyện thi THPT" };

export default async function AttemptResultPage({ params }: PageProps<"/student/attempt/[id]/result">) {
  const { id } = await params;
  const user = await requireRole("STUDENT");

  const result = await getAttemptResult(user.id, id);
  if (!result) {
    // Chưa nộp: quay lại trang làm bài. Không phải lượt của mình: như không tồn tại.
    const own = await db.attempt.findFirst({ where: { id, studentId: user.id }, select: { id: true } });
    if (own) redirect(`/student/attempt/${id}`);
    notFound();
  }

  const minutes = Math.max(1, Math.round((result.submittedAt.getTime() - result.startedAt.getTime()) / 60_000));
  const canRetry = result.attemptsUsed < result.maxAttempts;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold">{result.title}</h1>
          <p className="text-sm text-slate-600">
            Lần làm {result.attemptNo}/{result.maxAttempts} · Nộp lúc {formatVn(result.submittedAt)}
          </p>
        </div>

        <section aria-label="Điểm" className={`${card} text-center`}>
          <p className="text-sm text-slate-600">Điểm của bạn</p>
          <p className="mt-1 text-6xl font-bold text-primary">
            {formatPoints(result.score)}
            <span className="text-2xl font-medium text-slate-500"> / 10</span>
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-600">Câu đúng hoàn toàn</dt>
              <dd className="mt-1 text-xl font-semibold">
                {result.correctCount}/{result.totalQuestions}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-600">Câu đã làm</dt>
              <dd className="mt-1 text-xl font-semibold">
                {result.answeredCount}/{result.totalQuestions}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-slate-600">Thời gian</dt>
              <dd className="mt-1 text-xl font-semibold">{minutes} phút</dd>
            </div>
          </dl>
        </section>

        <div className="flex flex-wrap items-start gap-3">
          {canRetry && <StartAttemptForm assignmentId={result.assignmentId} label="Làm lại" />}
          <Link href="/student/classes" className={btnSecondary}>
            Về lớp của tôi
          </Link>
          <Link href="/join" className={btnSecondary}>
            Vào bài khác
          </Link>
        </div>
      </main>
    </>
  );
}
