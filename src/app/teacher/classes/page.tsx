import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { ClassForm } from "@/components/class-form";
import { card } from "@/components/ui";
import { createClass } from "@/app/actions/classes";
import { listSubjects, listTeacherClasses } from "@/lib/classes";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Lớp học | Luyện thi THPT" };

export default async function TeacherClassesPage() {
  const user = await requireRole("TEACHER");
  const [classes, subjects] = await Promise.all([listTeacherClasses(user.id, true), listSubjects()]);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Lớp học của tôi</h1>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-label="Danh sách lớp" className="space-y-3">
            {classes.length === 0 ? (
              <p className={`${card} text-slate-600`}>Bạn chưa có lớp nào. Hãy tạo lớp đầu tiên ở bên cạnh.</p>
            ) : (
              classes.map((c) => (
                <Link
                  key={c.id}
                  href={`/teacher/classes/${c.id}`}
                  className={`${card} block hover:ring-primary ${c.isArchived ? "opacity-70" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-semibold">{c.name}</span>
                    {c.isArchived && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Đã lưu trữ</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {[c.subject?.name, c.schoolYear].filter(Boolean).join(" · ") || "Chưa gắn môn, năm học"}
                  </p>
                  <p className="mt-2 text-sm">
                    <span className="font-medium">{c._count.members}</span> học sinh · Mã lớp{" "}
                    <span className="font-mono font-semibold tracking-widest">{c.joinCode}</span>
                  </p>
                </Link>
              ))
            )}
          </section>

          <section aria-label="Tạo lớp mới" className={card}>
            <h2 className="mb-4 text-lg font-semibold">Tạo lớp mới</h2>
            <ClassForm action={createClass} subjects={subjects} submitLabel="Tạo lớp" />
          </section>
        </div>
      </main>
    </>
  );
}
