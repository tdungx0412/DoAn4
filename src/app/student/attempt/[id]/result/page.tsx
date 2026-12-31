import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { StartAttemptForm } from "@/components/start-attempt-form";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { getAttemptResult } from "@/lib/attempts";
import { getReviewAccess } from "@/lib/results";
import { LeaderboardCard } from "@/components/leaderboard-card";
import { getLeaderboardForStudent } from "@/lib/leaderboard-queries";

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
  // Chỉ mời làm lại khi còn lượt VÀ bài đang mở (bài đã đóng hoặc tạm đóng thì máy chủ cũng sẽ từ chối).
  const canRetry = result.attemptsUsed < result.maxAttempts && result.assignmentOpen;
  // Quyền xem lại và bảng xếp hạng độc lập nhau: chạy cùng lúc.
  // Bảng xếp hạng là null khi giáo viên tắt (học sinh đã nộp nên điều kiện còn lại luôn thỏa).
  const [access, leaderboard] = await Promise.all([getReviewAccess(user.id, id), getLeaderboardForStudent(user.id, result.assignmentId)]);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-8">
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

        {leaderboard && <LeaderboardCard board={leaderboard} title="Bảng xếp hạng" />}

        {access?.visibility.kind === "available" && (
          <section aria-label="Xem lại" className={`${card} flex flex-wrap items-center justify-between gap-3`}>
            <p className="text-slate-700">Xem từng câu đúng, sai, đáp án và giải thích.</p>
            <Link href={`/student/attempt/${id}/review`} className={btnPrimary}>
              Xem lại bài làm
            </Link>
          </section>
        )}
        {access?.visibility.kind === "after_close" && (
          <p role="note" className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">
            Đáp án và lời giải sẽ hiện sau khi bài đóng
            {access.closeAt ? ` (${formatVn(access.closeAt)})` : ""}.
          </p>
        )}
        {access?.visibility.kind === "after_last_attempt" && (
          <p role="note" className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">
            Bạn còn {access.visibility.attemptsLeft} lượt làm. Đáp án và lời giải sẽ hiện khi bạn dùng hết lượt hoặc khi bài đóng.
          </p>
        )}
        {access?.visibility.kind === "never" && (
          <p role="note" className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-700">
            Giáo viên không hiện đáp án cho bài này.
          </p>
        )}

        <div className="flex flex-wrap items-start gap-3">
          {canRetry && <StartAttemptForm assignmentId={result.assignmentId} label="Làm lại" />}
          {result.isPublic ? (
            <Link href="/student/practice" className={btnSecondary}>
              Về kho đề luyện tập
            </Link>
          ) : (
            <Link href="/student/classes" className={btnSecondary}>
              Về lớp của tôi
            </Link>
          )}
          <Link href="/join" className={btnSecondary}>
            Vào bài khác
          </Link>
        </div>
      </main>
    </>
  );
}
