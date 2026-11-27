import { NextResponse, type NextRequest } from "next/server";
import { decrypt } from "@/lib/jwt";
import { canAccess, homePathForRole, requiredRoleForPath } from "@/lib/roles";

// Kiểm tra "lạc quan" chỉ dựa vào cookie, không truy vấn CSDL.
// Kiểm tra thật (đọc CSDL) nằm ở requireRole() trong src/lib/dal.ts.
export default async function proxy(req: NextRequest) {
  const required = requiredRoleForPath(req.nextUrl.pathname);
  if (!required) return NextResponse.next();

  const session = await decrypt(req.cookies.get("session")?.value);
  if (!session) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  if (!canAccess(session.role, required)) {
    return NextResponse.redirect(new URL(homePathForRole(session.role), req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/teacher/:path*", "/student/:path*"],
};
