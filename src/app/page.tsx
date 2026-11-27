import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <h1 className="text-3xl font-bold sm:text-4xl">Luyện thi trắc nghiệm THPT</h1>
      <p className="max-w-xl text-slate-600">
        Giáo viên soạn đề và giao bài cho lớp. Học sinh làm bài có đồng hồ, nộp bài và xem kết quả ngay.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/login"
          className="min-h-11 rounded-lg bg-accent px-6 py-2.5 font-semibold text-white hover:bg-accent-hover"
        >
          Đăng nhập
        </Link>
        <Link
          href="/register"
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-6 py-2.5 font-semibold hover:bg-slate-50"
        >
          Đăng ký
        </Link>
      </div>
    </main>
  );
}
