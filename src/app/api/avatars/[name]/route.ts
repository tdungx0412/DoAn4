import { getCurrentUser } from "@/lib/dal";
import { readAvatarFile } from "@/lib/storage";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Ảnh đại diện: phải đăng nhập (mọi vai trò) mới xem được, khác với ảnh minh họa câu hỏi ở /api/uploads. */
export async function GET(_request: Request, ctx: RouteContext<"/api/avatars/[name]">) {
  if (!(await getCurrentUser())) return new Response("Bạn cần đăng nhập.", { status: 401 });

  const { name } = await ctx.params;
  const bytes = await readAvatarFile(name);
  if (!bytes) return new Response("Không tìm thấy", { status: 404 });

  const ext = name.slice(name.lastIndexOf(".") + 1);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      // Tên file là UUID mới mỗi lần đổi ảnh nên cache lâu được; "private" để máy chủ trung gian không giữ ảnh cá nhân.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
