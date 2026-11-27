import { notFound, redirect } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { requireRole } from "@/lib/dal";
import { loadAttemptView } from "@/lib/attempts";

export const metadata = { title: "Làm bài | Luyện thi THPT" };

export default async function AttemptPage({ params }: PageProps<"/student/attempt/[id]">) {
  const { id } = await params;
  const user = await requireRole("STUDENT");

  // Chỉ trả về lượt làm của chính học sinh này.
  const result = await loadAttemptView(user.id, id);
  if (result.kind === "not-found") notFound();
  if (result.kind === "submitted") redirect(`/student/attempt/${id}/result`);

  return <ExamRunner view={result.view} />;
}
