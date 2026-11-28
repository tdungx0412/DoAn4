import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { QuestionForm } from "@/components/question-form";
import { card } from "@/components/ui";
import { createQuestion } from "@/app/actions/questions";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Soạn câu hỏi | Luyện thi THPT" };

export default async function NewQuestionPage() {
  const user = await requireRole("TEACHER");
  const subjects = await listSubjects();

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-8">
        <Link href="/teacher/questions" className="text-sm text-primary hover:underline">
          ← Ngân hàng câu hỏi
        </Link>
        <h1 className="text-2xl font-bold">Soạn câu hỏi</h1>
        <div className={card}>
          <QuestionForm action={createQuestion} subjects={subjects} submitLabel="Lưu câu hỏi" />
        </div>
      </main>
    </>
  );
}
