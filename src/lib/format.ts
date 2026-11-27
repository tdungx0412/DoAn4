const pointsFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

/** 2.5 -> "2,5"; 10 -> "10"; 0.25 -> "0,25". */
export function formatPoints(value: number): string {
  return pointsFormatter.format(value);
}
