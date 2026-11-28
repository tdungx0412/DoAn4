import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { QuestionImportForm } from "@/components/question-import-form";
import { btnSecondary, card } from "@/components/ui";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { MAX_IMPORT_ROWS } from "@/lib/question-import";

export const metadata = { title: "Nhập câu hỏi từ Excel | Luyện thi THPT" };

export default async function ImportQuestionsPage() {
  const user = await requireRole("TEACHER");
  const subjects = await listSubjects();

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href="/teacher/questions" className="text-sm text-primary hover:underline">
            ← Ngân hàng câu hỏi
          </Link>
          <h1 className="mt-2 text-2xl font-bold">Nhập câu hỏi từ Excel</h1>
        </div>

        <section aria-label="Hướng dẫn" className={`${card} space-y-3`}>
          <h2 className="text-lg font-semibold">Cách làm</h2>
          <ol className="list-inside list-decimal space-y-1 text-slate-700">
            <li>Tải file mẫu, xóa các dòng ví dụ rồi nhập câu hỏi của bạn (mỗi dòng một câu).</li>
            <li>Chọn môn, chọn file đã nhập rồi bấm &quot;Nhập câu hỏi&quot;.</li>
            <li>Nếu có dòng sai, hệ thống báo rõ dòng nào sai gì. Sửa rồi tải lại; chưa có câu nào bị lưu khi còn lỗi.</li>
          </ol>
          <p className="text-sm text-slate-600">
            Mỗi lần tối đa {MAX_IMPORT_ROWS} câu. Hỗ trợ 3 dạng: CHON1 (chọn 1 đáp án), DUNGSAI (Đúng/Sai 4 ý), TRALOI (trả lời ngắn). Công thức toán viết trong dấu đô la, ví dụ $x^2$. Tải lại cùng một file sẽ không tạo câu trùng.
          </p>
          <a href="/teacher/questions/import/template" download className={btnSecondary}>
            Tải file mẫu (.xlsx)
          </a>
        </section>

        <section aria-label="Tải file lên" className={card}>
          <QuestionImportForm subjects={subjects} />
        </section>
      </main>
    </>
  );
}
