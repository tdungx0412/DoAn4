import { readImage } from "@/lib/storage";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

export async function GET(_request: Request, ctx: RouteContext<"/api/uploads/[name]">) {
  const { name } = await ctx.params;
  const bytes = await readImage(name);
  if (!bytes) return new Response("Không tìm thấy", { status: 404 });

  const ext = name.slice(name.lastIndexOf(".") + 1);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      // Tên file là UUID duy nhất nên có thể cache lâu.
      "Cache-Control": "public, max-age=31536000, immutable",
      // Không cho trình duyệt đoán kiểu khác (chống chạy file giả ảnh).
      "X-Content-Type-Options": "nosniff",
    },
  });
}
