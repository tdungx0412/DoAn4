const pointsFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

/** 2.5 -> "2,5"; 10 -> "10"; 0.25 -> "0,25". */
export function formatPoints(value: number): string {
  return pointsFormatter.format(value);
}

/** Thời gian còn lại dạng dễ đọc: "dưới 1 phút", "25 phút", "2 giờ 5 phút", "3 ngày". */
export function describeTimeLeft(ms: number): string {
  if (ms < 60_000) return "dưới 1 phút";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
  }
  return `${Math.floor(hours / 24)} ngày`;
}
