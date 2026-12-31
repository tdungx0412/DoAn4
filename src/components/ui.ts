// Các lớp Tailwind dùng chung để giao diện đồng nhất.
// Mọi nút có min-h-11 (44px) cho ngón tay trên điện thoại, đổi màu mượt khi rê chuột và lún nhẹ khi bấm.
const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

export const btnPrimary = `${btnBase} bg-accent font-semibold text-white shadow-sm hover:bg-accent-hover`;
export const btnSecondary = `${btnBase} border border-slate-300 bg-white font-medium hover:border-slate-400 hover:bg-slate-50`;
export const btnDanger = `${btnBase} border border-red-300 bg-white font-medium text-red-700 hover:bg-red-50`;
export const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6";

/** Tiêu đề trang: cùng cỡ chữ và độ đậm ở mọi trang. */
export const pageTitle = "text-2xl font-bold tracking-tight text-slate-900";

/** Liên kết chữ: cùng màu chủ đạo, gạch chân khi rê chuột. */
export const textLink = "font-medium text-primary underline-offset-2 hover:underline";

// Nhãn nhỏ dạng viên thuốc (loại câu, mức độ, trạng thái...). Ghép: `${badge} ${badgeTone.blue}`.
export const badge = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";
export const badgeTone = {
  slate: "bg-slate-100 text-slate-700",
  blue: "bg-blue-50 text-primary",
  green: "bg-green-50 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-50 text-red-700",
  solid: "bg-primary text-white",
} as const;

// Hộp thông báo: lỗi và cảnh báo đặt role="alert" ở chỗ dùng; thành công dùng role="status".
export const alertError = "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700";
export const alertSuccess = "rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800";
export const alertInfo = "rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900";
export const alertWarn = "rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900";
