import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { QuestionView } from "@/components/question-view";
import { btnSecondary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { getExamForPreview } from "@/lib/exams";
import { formatPoints } from "@/lib/format";
import { totalPoints } from "@/lib/exam-scoring";

export const metadata = { title: "Xem trước đề | Luyện thi THPT" };

export default async function ExamPreviewPage({ params, searchParams }: PageProps<"/teacher/exams/[id]/preview">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireRole("TEACHER");

  const exam = await getExamForPreview(user.id, id);
  if (!exam) notFound();

  const showAnswers = (Array.isArray(sp.answers) ? sp.answers[0] : sp.answers) === "1";
  const total = totalPoints(exam.questions.map((q) => q.points));

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href={`/teacher/exams/${exam.id}`} className="text-sm text-primary hover:underline">
            ← Quay lại soạn đề
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{exam.title}</h1>
          <p className="text-sm text-slate-600">
            {exam.subject.name} · {exam.questions.length} câu · {formatPoints(total)} điểm
          </p>
          {exam.description && <p className="mt-2 text-slate-700">{exam.description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={showAnswers ? `/teacher/exams/${exam.id}/preview` : `/teacher/exams/${exam.id}/preview?answers=1`}
            className={btnSecondary}
          >
            {showAnswers ? "Ẩn đáp án" : "Hiện đáp án"}
          </Link>
          <span className="text-sm text-slate-500">
            {showAnswers ? "Đang hiện đáp án (chỉ giáo viên thấy)." : "Đây là giao diện học sinh sẽ thấy."}
          </span>
        </div>

        {exam.questions.length === 0 ? (
          <p className={`${card} text-slate-600`}>Đề chưa có câu nào.</p>
        ) : (
          exam.questions.map((eq, i) => (
            <div key={eq.question.id} className={card}>
              <QuestionView
                index={i + 1}
                points={eq.points}
                showAnswers={showAnswers}
                question={{
                  type: eq.question.type,
                  content: eq.question.content,
                  imageUrl: eq.question.imageUrl,
                  explanation: eq.question.explanation,
                  correctText: eq.question.correctText,
                  options: eq.question.options,
                }}
              />
            </div>
          ))
        )}
      </main>
    </>
  );
}
