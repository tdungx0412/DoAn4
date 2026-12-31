import Link from "next/link";
import { btnPrimary, btnSecondary, card } from "@/components/ui";

const FEATURES = [
  { icon: "✎", title: "Soạn đề theo cấu trúc THPT", text: "Câu chọn 1 đáp án, Đúng/Sai 4 ý và trả lời ngắn, có công thức toán và ảnh minh họa." },
  { icon: "⏱", title: "Làm bài có đồng hồ", text: "Học sinh vào bằng mã lớp hoặc mã bài, làm trong thời gian quy định, tự lưu từng câu." },
  { icon: "✓", title: "Chấm điểm và xem kết quả ngay", text: "Điểm có ngay sau khi nộp, giáo viên theo dõi bảng điểm, thống kê từng câu và xuất Excel." },
] as const;

const STEPS = ["Giáo viên tạo lớp và soạn đề", "Giao bài cho lớp hoặc phát mã bài", "Học sinh làm bài và xem kết quả"] as const;

export default function Home() {
  return (
    <main id="main" className="flex flex-1 flex-col">
      <section className="bg-linear-to-b from-blue-50 to-slate-50 px-4 pb-14 pt-16 text-center sm:pb-20 sm:pt-24">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-primary shadow-sm ring-1 ring-slate-200">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            Luyện thi THPT
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">Luyện thi trắc nghiệm THPT</h1>
          <p className="max-w-xl text-lg text-slate-600">
            Giáo viên soạn đề và giao bài cho lớp. Học sinh làm bài có đồng hồ, nộp bài và xem kết quả ngay.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/login" className={`${btnPrimary} px-6`}>
              Đăng nhập
            </Link>
            <Link href="/register" className={`${btnSecondary} px-6`}>
              Tạo tài khoản
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Tính năng" className="mx-auto w-full max-w-5xl px-4 py-12">
        <ul className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <li key={f.title} className={`${card} text-left`}>
              <span aria-hidden="true" className="mb-3 grid size-10 place-items-center rounded-lg bg-blue-50 text-xl text-primary">
                {f.icon}
              </span>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Cách dùng" className="border-t border-slate-200 bg-white px-4 py-12">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-6 text-center text-xl font-bold">Ba bước để bắt đầu</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step} className="flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-bold text-white">
                  {i + 1}
                </span>
                <span className="text-slate-700">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
