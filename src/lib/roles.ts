export type AppRole = "TEACHER" | "STUDENT" | "ADMIN";

/** Trang chủ của từng vai trò sau khi đăng nhập. */
export function homePathForRole(role: AppRole): string {
  switch (role) {
    case "TEACHER":
      return "/teacher";
    case "STUDENT":
      return "/student";
    case "ADMIN":
      return "/teacher";
  }
}

/** Vai trò nào được vào đường dẫn nào. Trả về null nếu đường dẫn công khai. */
export function requiredRoleForPath(pathname: string): AppRole | null {
  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) return "TEACHER";
  if (pathname === "/student" || pathname.startsWith("/student/")) return "STUDENT";
  return null;
}

/** ADMIN được vào cả khu vực giáo viên. */
export function canAccess(role: AppRole, required: AppRole): boolean {
  return role === required || (role === "ADMIN" && required === "TEACHER");
}
