"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Tải lại dữ liệu của trang (không mất vị trí cuộn) theo chu kỳ, chỉ khi tab đang được xem. */
export function AutoRefresh({ intervalMs = 15_000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [router, intervalMs]);
  return <p className="text-xs text-slate-500">Trang tự cập nhật mỗi {Math.round(intervalMs / 1000)} giây khi bài còn mở.</p>;
}
