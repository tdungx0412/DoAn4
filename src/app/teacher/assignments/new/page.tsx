import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { AssignmentForm } from "@/components/assignment-form";
import { card } from "@/components/ui";
import { createAssignment } from "@/app/actions/assignments";
import { listActiveClasses, listAssignableExams } from "@/lib/assignments";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Giao bài | Luyện thi THPT" };

export default async function NewAssignmentPage({ searchParams }: PageProps<"/teacher/assignments/new">) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;
  const [exams, classes] = await Promise.all([listAssignableExams(user.id), listActiveClasses(user.id)]);

  // Chỉ chọn sẵn đề nếu đề đó thật sự là của giáo viên và giao được.
  const wanted = Array.isArray(sp.examId) ? sp.examId[0] : sp.examId;
  const defaultExamId = exams.some((e) => e.id === wanted) ? wanted : undefined;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 py-8">
        <Link href="/teacher/assignments" className="text-sm text-primary hover:underline">
          ← Tất cả bài giao
        </Link>
        <h1 className="text-2xl font-bold">Giao bài</h1>
        <div className={card}>
          <AssignmentForm action={createAssignment} exams={exams} classes={classes} defaultExamId={defaultExamId} />
        </div>
      </main>
    </>
  );
}
