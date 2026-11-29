"use server";

import { hash, hashSync, compare } from "bcryptjs";
import * as z from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LoginSchema, RegisterSchema, type FormState } from "@/lib/definitions";
import { createSession, deleteSession } from "@/lib/session";
import { homePathForRole } from "@/lib/roles";
import { clientIp, limiter, RULES, tooManyMessage } from "@/lib/rate-limit";
import { safeNextPath } from "@/lib/safe-redirect";

const BCRYPT_COST = 10;

// Dùng khi không tìm thấy email, để thời gian phản hồi không lộ email nào tồn tại.
const DUMMY_HASH = hashSync("mat-khau-gia-de-chong-do-thoi-gian", BCRYPT_COST);

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export async function register(_state: FormState, formData: FormData): Promise<FormState> {
  const values = { name: str(formData.get("name")), email: str(formData.get("email")), role: str(formData.get("role")) };
  const parsed = RegisterSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const { name, email, password, role } = parsed.data;

  // Chống tạo tài khoản hàng loạt: mỗi địa chỉ IP chỉ đăng ký được vài lần mỗi giờ.
  const ipKey = `register:${clientIp(await headers())}`;
  const gate = limiter.check(ipKey, RULES.register);
  if (gate.blocked) return { message: tooManyMessage(gate.retryAfterMs), values };
  limiter.record(ipKey, RULES.register);

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { errors: { email: ["Email này đã được đăng ký."] }, values };
  }

  let user;
  try {
    user = await db.user.create({
      data: { name, email, passwordHash: await hash(password, BCRYPT_COST), role },
      select: { id: true, role: true },
    });
  } catch (error) {
    // Hai người đăng ký cùng email cùng lúc: khóa duy nhất của CSDL chặn lại.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { errors: { email: ["Email này đã được đăng ký."] }, values };
    }
    console.error("Lỗi tạo tài khoản", error);
    return { message: "Không tạo được tài khoản. Hãy thử lại sau.", values };
  }

  await createSession(user.id, user.role);
  // Quay lại trang đang định vào (ví dụ link bài thi) nếu đường dẫn an toàn, không thì về trang chủ của vai trò.
  redirect(safeNextPath(formData.get("next")) ?? homePathForRole(user.role));
}

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
  const values = { email: str(formData.get("email")) };
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const { email, password } = parsed.data;

  // Chặn sớm (trước cả truy vấn CSDL và băm mật khẩu) nếu email hoặc địa chỉ IP đã thất bại quá nhiều lần.
  // Khóa theo email giữ nguyên tác dụng dù kẻ tấn công giả header x-forwarded-for để đổi IP.
  // GHI NHẬN lần thử NGAY LÚC kiểm tra (consume), trước khi băm mật khẩu: nếu chỉ ghi khi đã biết sai thì
  // nhiều yêu cầu gửi cùng lúc đều thấy "chưa bị chặn" và cùng lọt qua. Đăng nhập đúng thì hoàn lại.
  const emailKey = `login:email:${email}`;
  const ipKey = `login:ip:${clientIp(await headers())}`;
  const emailGate = limiter.consume(emailKey, RULES.loginEmail);
  if (emailGate.blocked) return { message: tooManyMessage(emailGate.retryAfterMs), values };
  const ipGate = limiter.consume(ipKey, RULES.loginIp);
  if (ipGate.blocked) {
    limiter.release(emailKey, emailGate.ticket);
    return { message: tooManyMessage(ipGate.retryAfterMs), values };
  }

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true, passwordHash: true },
  });

  const ok = await compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    return { message: "Email hoặc mật khẩu không đúng.", values };
  }

  limiter.reset(emailKey); // đăng nhập đúng thì xóa các lần sai trước đó của tài khoản này
  limiter.release(ipKey, ipGate.ticket); // lần đăng nhập đúng không tính là thất bại của IP
  await createSession(user.id, user.role);
  // Quay lại trang đang định vào (ví dụ link bài thi) nếu đường dẫn an toàn, không thì về trang chủ của vai trò.
  redirect(safeNextPath(formData.get("next")) ?? homePathForRole(user.role));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
