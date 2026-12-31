import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { btnPrimary, card } from "@/components/ui";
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
  if (result.kind === "voided") {
    return (
      <main id="main" className="mx-auto w-full max-w-xl flex-1 space-y-4 px-4 py-12">
        <div className={`${card} space-y-3`}>
          <h1 className="text-xl font-bold">Lượt làm này đã bị giáo viên hủy</h1>
          {result.reason && <p className="text-slate-700">Lý do: {result.reason}</p>}
          <p className="text-sm text-slate-600">Lượt này không được tính điểm. Nếu cần làm lại, hãy hỏi giáo viên để được cấp thêm lượt.</p>
          <Link href="/student" className={btnPrimary}>
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  return <ExamRunner view={result.view} />;
}
