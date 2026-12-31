import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { decrypt } from "@/lib/jwt";
import { SESSION_COOKIE } from "@/lib/session";
import { isSessionRevoked } from "@/lib/password-reset";
import { canAccess, homePathForRole, type AppRole } from "@/lib/roles";

/**
 * Lấy người dùng hiện tại từ cookie phiên và kiểm tra lại trong CSDL
 * (vai trò luôn lấy từ CSDL, không tin vai trò ghi trong cookie).
 * Phiên cấp trước lần đổi mật khẩu gần nhất bị vô hiệu (đổi hoặc đặt lại mật khẩu thì các máy khác phải đăng nhập lại).
 * Chỉ trả về các trường an toàn, không bao giờ trả passwordHash.
 */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await decrypt(token);
  if (!session) return null;

  const row = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, passwordChangedAt: true, avatarUrl: true },
  });
  if (!row || isSessionRevoked(session.iat, row.passwordChangedAt)) return null;
  return { id: row.id, name: row.name, email: row.email, role: row.role, avatarUrl: row.avatarUrl };
});

/** Bắt buộc đã đăng nhập, nếu chưa thì chuyển về /login. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Bắt buộc đúng vai trò, sai vai trò thì chuyển về trang chủ của vai trò đó. */
export async function requireRole(required: AppRole) {
  const user = await requireUser();
  if (!canAccess(user.role, required)) redirect(homePathForRole(user.role));
  return user;
}
