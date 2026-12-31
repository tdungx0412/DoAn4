import { initialOf } from "@/lib/avatar-rules";

const SIZE = {
  xs: "size-7 text-xs",
  sm: "size-8 text-sm",
  md: "size-9 text-base",
  lg: "size-24 text-4xl",
} as const;

/**
 * Hình đại diện: ảnh nếu người dùng đã đặt, không thì chữ cái cuối của tên.
 * Chỉ để trang trí (tên luôn hiện cạnh bên), nên ẩn với trình đọc màn hình.
 */
export function Avatar({ name, avatarUrl, size = "md", className = "" }: { name: string; avatarUrl?: string | null; size?: keyof typeof SIZE; className?: string }) {
  const base = `${SIZE[size]} shrink-0 rounded-full ${className}`;
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={avatarUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className={`${base} object-cover`} />
    );
  }
  return (
    <span aria-hidden="true" className={`${base} grid place-items-center bg-blue-100 font-semibold text-primary`}>
      {initialOf(name)}
    </span>
  );
}
