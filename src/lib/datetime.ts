// Toàn bộ giờ trong hệ thống được hiểu và hiển thị theo giờ Việt Nam (UTC+7),
// bất kể máy chủ hay trình duyệt đang đặt múi giờ nào.
const VN_TZ = "Asia/Ho_Chi_Minh";
const INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const inputFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: VN_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Dùng cho ô `datetime-local`: Date -> "2026-12-01T07:00" (giờ VN). */
export function toVnInput(date: Date): string {
  return inputFormatter.format(date).replace(" ", "T");
}

/** Đọc giá trị ô `datetime-local` ("2026-12-01T07:00") là giờ VN. Sai định dạng hoặc ngày không có thật thì trả null. */
export function parseVnDateTime(value: string): Date | null {
  const text = value.trim();
  if (!INPUT_PATTERN.test(text)) return null;
  const date = new Date(`${text}:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  // Chặn ngày không tồn tại (31/02 sẽ bị JS tự nhảy sang tháng sau).
  return toVnInput(date) === text ? date : null;
}

/** Hiển thị: "07:00 01/12/2026" (giờ VN). */
export function formatVn(date: Date): string {
  const [d, t] = toVnInput(date).split("T");
  const [y, m, day] = d.split("-");
  return `${t} ${day}/${m}/${y}`;
}
