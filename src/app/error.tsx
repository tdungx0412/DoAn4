"use client";

import Link from "next/link";
import { useEffect } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui";

// Next.js 16: hàm thử lại tên là `retry` (không phải `reset` như các bản cũ).
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Ghi lại để lập trình viên xem; người dùng không thấy chi tiết kỹ thuật.
    console.error(error);
  }, [error]);

  // `digest` là mã tham chiếu để đối chiếu với nhật ký máy chủ, không chứa thông tin nhạy cảm.
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center" role="alert">
      <h1 className="text-2xl font-bold">Có lỗi xảy ra</h1>
      <p className="max-w-md text-slate-600">
        Hệ thống chưa xử lý được yêu cầu của bạn. Dữ liệu bạn đã lưu không bị mất. Hãy thử lại sau ít giây.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className={`${btnPrimary} px-6`}
        >
          Thử lại
        </button>
        <Link href="/" className={`${btnSecondary} px-6`}>
          Về trang chủ
        </Link>
      </div>
      {digest && <p className="text-xs text-slate-500">Mã lỗi: {digest}</p>}
    </main>
  );
}
