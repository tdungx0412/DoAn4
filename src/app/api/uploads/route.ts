import { getCurrentUser } from "@/lib/dal";
import { checkUploadLength, detectImageKind, MAX_IMAGE_BYTES } from "@/lib/image-validate";
import { saveImage } from "@/lib/storage";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return Response.json({ error: "Chỉ giáo viên được tải ảnh lên." }, { status: 403 });
  }

  // Từ chối sớm theo Content-Length, trước khi đọc nội dung. BẮT BUỘC có header này (xem checkUploadLength):
  // thiếu thì formData() bên dưới sẽ đọc TOÀN BỘ body vào bộ nhớ trước khi kịp so file.size.
  // Trình duyệt luôn gửi Content-Length khi tải FormData lên, nên người dùng bình thường không bị ảnh hưởng.
  const lengthCheck = checkUploadLength(request.headers.get("content-length"));
  if (lengthCheck === "missing") {
    return Response.json({ error: "Thiếu kích thước dữ liệu gửi lên." }, { status: 411 });
  }
  if (lengthCheck === "too-large") {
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
