import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { QuestionImportForm } from "@/components/question-import-form";
import { btnSecondary, card } from "@/components/ui";
import { listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";
import { MAX_IMPORT_ROWS } from "@/lib/question-import";

export const metadata = { title: "Nhập câu hỏi từ file | Luyện thi THPT" };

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
          <h1 className="mt-2 text-2xl font-bold">Nhập câu hỏi từ file</h1>
        </div>

        <section aria-label="Hướng dẫn" className={`${card} space-y-3`}>
          <h2 className="text-lg font-semibold">Đề có sẵn bằng Word hoặc PDF</h2>
          <ol className="list-inside list-decimal space-y-1 text-slate-700">
            <li>
              Đề gõ theo kiểu thường gặp: mỗi câu bắt đầu bằng &quot;Câu 1&quot;, &quot;Câu 2&quot;…, các phương án bắt đầu bằng A, B, C, D.
            </li>
            <li>
              Đáp án đúng được nhận ra khi: phương án đúng được tô màu nền, gạch chân, đổi màu chữ hoặc in đậm (chỉ riêng phương án đó); hoặc có dòng
              &quot;Đáp án: B&quot; dưới câu; hoặc có bảng đáp án cuối đề (ví dụ &quot;1.B 2.C 3.A&quot;).
            </li>
            <li>Chọn môn, chọn file rồi bấm &quot;Đọc file&quot;. Hệ thống cho xem trước từng câu: kiểm tra đáp án, bỏ chọn câu không muốn nhập rồi mới lưu.</li>
          </ol>
          <p className="text-sm text-slate-600">
            Chỉ nhập được câu chọn 1 đáp án. Công thức của Word và hình ảnh chưa đọc được; file PDF phải có chữ (không phải ảnh chụp/scan). Có thể tạo luôn
            đề thi từ các câu vừa nhập.
          </p>
        </section>

        <section aria-label="Hướng dẫn Excel" className={`${card} space-y-3`}>
          <h2 className="text-lg font-semibold">Dùng file Excel mẫu</h2>
          <ol className="list-inside list-decimal space-y-1 text-slate-700">
            <li>Tải file mẫu, xóa các dòng ví dụ rồi nhập câu hỏi của bạn (mỗi dòng một câu).</li>
            <li>Chọn môn, chọn file đã nhập rồi bấm &quot;Đọc file&quot;: câu hỏi được lưu ngay.</li>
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
