import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { QuestionForm, type QuestionInitial } from "@/components/question-form";
import { btnPrimary, card } from "@/components/ui";
import { duplicateQuestion, updateQuestion } from "@/app/actions/questions";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { getQuestionForEdit } from "@/lib/questions";

export const metadata = { title: "Sửa câu hỏi | Luyện thi THPT" };

export default async function EditQuestionPage({ params }: PageProps<"/teacher/questions/[id]/edit">) {
  const { id } = await params;
  const user = await requireRole("TEACHER");
  // Chỉ trả về nếu là câu của giáo viên này.
  const [question, subjects] = await Promise.all([getQuestionForEdit(user.id, id), listSubjects()]);
  if (!question) notFound();

  // Số đề ĐÃ GIAO đang dùng câu này.
  const locked = question._count.examQuestions > 0;

  const initial: QuestionInitial = {
    subjectId: question.subjectId,
    type: question.type,
    content: question.content,
    imageUrl: question.imageUrl ?? "",
    explanation: question.explanation ?? "",
    topic: question.topic ?? "",
    level: question.level,
    correctText: question.correctText ?? "",
    options: question.options.map((o) => ({ label: o.label, content: o.content, isCorrect: o.isCorrect })),
  };

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-8">
        <Link href="/teacher/questions" className="text-sm text-primary hover:underline">
          ← Ngân hàng câu hỏi
        </Link>
        <h1 className="text-2xl font-bold">Sửa câu hỏi</h1>
        {locked ? (
          <div className={`${card} space-y-3`}>
            <p role="note" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Câu hỏi này nằm trong đề đã giao nên không sửa trực tiếp được, để kết quả các bài đã làm không bị sai.
              Hãy nhân bản câu hỏi rồi sửa bản sao, sau đó thay vào đề mới.
            </p>
            <form action={duplicateQuestion.bind(null, question.id)}>
              <button type="submit" className={btnPrimary}>
                Nhân bản để sửa
              </button>
            </form>
          </div>
        ) : (
          <div className={card}>
            <QuestionForm
              action={updateQuestion.bind(null, question.id)}
              subjects={subjects}
              initial={initial}
              submitLabel="Lưu thay đổi"
            />
          </div>
        )}
      </main>
    </>
  );
}
