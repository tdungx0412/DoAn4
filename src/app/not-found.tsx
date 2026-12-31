import Link from "next/link";
import { btnPrimary } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-3xl font-bold">Không tìm thấy trang</h1>
      <p className="max-w-md text-slate-600">
        Trang bạn mở không tồn tại, hoặc bạn không có quyền xem nội dung này.
      </p>
      <Link href="/" className={`${btnPrimary} px-6`}>
        Về trang chủ
      </Link>
    </main>
  );
}
