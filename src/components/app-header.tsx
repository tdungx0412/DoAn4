import { logout } from "@/app/actions/auth";

const ROLE_LABEL = { TEACHER: "Giáo viên", STUDENT: "Học sinh", ADMIN: "Quản trị" } as const;

export function AppHeader({ name, role }: { name: string; role: keyof typeof ROLE_LABEL }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <span className="font-bold text-primary">Luyện thi THPT</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-right">
            <span className="block font-medium">{name}</span>
            <span className="block text-slate-500">{ROLE_LABEL[role]}</span>
          </span>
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
