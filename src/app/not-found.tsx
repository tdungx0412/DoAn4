import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-3xl font-bold">Không tìm thấy trang</h1>
      <p className="max-w-md text-slate-600">
        Trang bạn mở không tồn tại, hoặc bạn không có quyền xem nội dung này.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-accent px-6 py-2.5 font-semibold text-white hover:bg-accent-hover"
      >
        Về trang chủ
      </Link>
    </main>
  );
}
