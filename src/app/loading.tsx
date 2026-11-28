// Khung chờ hiển thị ngay khi chuyển trang, trong lúc dữ liệu đang tải.
export default function Loading() {
  return (
    <div className="flex flex-1 flex-col" role="status" aria-live="polite" aria-label="Đang tải">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />
          <div className="h-8 w-24 animate-pulse rounded bg-slate-200" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
      </div>
      <span className="sr-only">Đang tải...</span>
    </div>
  );
}
