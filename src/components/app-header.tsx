import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { Avatar } from "@/components/avatar";
import { NavLinks } from "@/components/nav-links";
import { getCurrentUser } from "@/lib/dal";

const ROLE_LABEL = { TEACHER: "Giáo viên", STUDENT: "Học sinh", ADMIN: "Quản trị" } as const;
type Role = keyof typeof ROLE_LABEL;

const NAV: Record<"TEACHER" | "STUDENT", { href: string; label: string; exact?: boolean }[]> = {
  TEACHER: [
    { href: "/teacher", label: "Tổng quan", exact: true },
    { href: "/teacher/classes", label: "Lớp học" },
    { href: "/teacher/questions", label: "Câu hỏi" },
    { href: "/teacher/exams", label: "Đề thi" },
    { href: "/teacher/assignments", label: "Bài giao" },
  ],
  STUDENT: [
    { href: "/student", label: "Tổng quan", exact: true },
    { href: "/student/practice", label: "Luyện tập" },
    { href: "/student/classes", label: "Lớp của tôi" },
    { href: "/student/results", label: "Kết quả" },
    { href: "/join", label: "Vào bài" },
  ],
};

export async function AppHeader({ name, role }: { name: string; role: Role }) {
  // getCurrentUser đã được cache trong cùng một yêu cầu (trang đã gọi requireRole), nên không thêm lượt truy vấn CSDL.
  const me = await getCurrentUser();
  const links = NAV[role === "STUDENT" ? "STUDENT" : "TEACHER"];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-medium focus:text-primary focus:shadow"
      >
        Bỏ qua đến nội dung chính
      </a>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 md:flex-nowrap md:py-3">
        <Link href={role === "STUDENT" ? "/student" : "/teacher"} className="flex items-center gap-2 font-bold text-primary">
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary text-sm text-white">
            LT
          </span>
          Luyện thi THPT
        </Link>
        {/* Điện thoại: thanh điều hướng xuống hàng riêng, rộng hết màn hình và cuộn ngang được. */}
        <div className="order-last w-full min-w-0 md:order-none md:ml-4 md:w-auto md:flex-1">
          <NavLinks items={links} />
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <Link href="/account" aria-label="Tài khoản của tôi" className="flex items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-slate-100">
            <Avatar name={name} avatarUrl={me?.avatarUrl} />
            <span className="hidden text-right sm:block">
              <span className="block max-w-40 truncate font-medium">{name}</span>
              <span className="block text-slate-500">{ROLE_LABEL[role]}</span>
            </span>
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 font-medium transition hover:border-slate-400 hover:bg-slate-50"
            >
              Đăng xuất
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
