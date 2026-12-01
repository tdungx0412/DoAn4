import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { NavLinks } from "@/components/nav-links";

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

export function AppHeader({ name, role }: { name: string; role: Role }) {
  const links = NAV[role === "STUDENT" ? "STUDENT" : "TEACHER"];

  return (
    <header className="border-b border-slate-200 bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-medium focus:text-primary focus:shadow"
      >
        Bỏ qua đến nội dung chính
      </a>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <span className="font-bold text-primary">Luyện thi THPT</span>
          <NavLinks items={links} />
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/account" aria-label="Tài khoản của tôi" className="rounded-lg px-2 py-1 text-right hover:bg-slate-50">
            <span className="block font-medium">{name}</span>
            <span className="block text-slate-500">{ROLE_LABEL[role]}</span>
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 font-medium hover:bg-slate-50"
            >
              Đăng xuất
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
