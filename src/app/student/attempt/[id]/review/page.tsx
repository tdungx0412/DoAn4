import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ReviewItemView } from "@/components/review-item";
import { btnSecondary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { formatPoints } from "@/lib/format";
import { getAttemptReview } from "@/lib/results";

export const metadata = { title: "Xem lại bài làm | Luyện thi THPT" };

export default async function ReviewPage({ params }: PageProps<"/student/attempt/[id]/review">) {
  const { id } = await params;
  const user = await requireRole("STUDENT");

  // Chỉ lượt làm của chính học sinh này; đáp án chỉ được đọc khi chế độ hiện đáp án cho phép.
  const review = await getAttemptReview(user.id, id);
  if (review.kind === "not-found") notFound();
  if (review.kind === "in-progress") redirect(`/student/attempt/${id}`);
  if (review.kind === "hidden") redirect(`/student/attempt/${id}/result`);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href={`/student/attempt/${id}/result`} className="text-sm text-primary hover:underline">
            ← Kết quả
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{review.title}</h1>
          <p className="text-sm text-slate-600">
            Lần làm {review.attemptNo} · {formatPoints(review.score)} / 10 điểm
            {review.submittedAt && ` · Nộp lúc ${formatVn(review.submittedAt)}`}
          </p>
        </div>

        {review.items.map((item, i) => (
          <div key={item.questionId} className={card}>
            <ReviewItemView index={i + 1} item={item} />
          </div>
        ))}

        <Link href={`/student/attempt/${id}/result`} className={btnSecondary}>
          Về trang kết quả
        </Link>
      </main>
    </>
  );
}
