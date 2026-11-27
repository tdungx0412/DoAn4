import { getCurrentUser } from "@/lib/dal";
import { detectImageKind, MAX_IMAGE_BYTES } from "@/lib/image-validate";
import { saveImage } from "@/lib/storage";

// Phần thừa của multipart (ranh giới, tên trường) so với kích thước file.
const MULTIPART_OVERHEAD = 16 * 1024;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return Response.json({ error: "Chỉ giáo viên được tải ảnh lên." }, { status: 403 });
  }

  // Từ chối sớm theo Content-Length, trước khi đọc cả nội dung.
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length > MAX_IMAGE_BYTES + MULTIPART_OVERHEAD) {
    return Response.json({ error: "Ảnh quá lớn (tối đa 2MB)." }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Hãy chọn một file ảnh." }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return Response.json({ error: "Ảnh quá lớn (tối đa 2MB)." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectImageKind(bytes);
  if (!kind) {
    return Response.json({ error: "Chỉ nhận ảnh PNG, JPG hoặc WebP." }, { status: 415 });
  }

  const name = await saveImage(bytes, kind.ext);
  return Response.json({ url: `/api/uploads/${name}` }, { status: 201 });
}
