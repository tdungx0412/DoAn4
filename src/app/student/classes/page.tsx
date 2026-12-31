import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { JoinClassForm } from "@/components/join-class-form";
import { badge, badgeTone, btnDanger, card } from "@/components/ui";
import { leaveClass } from "@/app/actions/classes";
import { listStudentClasses } from "@/lib/classes";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Lớp của tôi | Luyện thi THPT" };

export default async function StudentClassesPage() {
  const user = await requireRole("STUDENT");
  const memberships = await listStudentClasses(user.id);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Lớp của tôi</h1>

        <section aria-label="Vào lớp" className={card}>
          <JoinClassForm />
        </section>

        <section aria-label="Danh sách lớp" className="space-y-3">
          {memberships.length === 0 ? (
            <p className={`${card} text-slate-600`}>Bạn chưa vào lớp nào. Hãy nhập mã lớp ở trên.</p>
          ) : (
            memberships.map(({ status, class: c }) => (
              <div key={c.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {status === "APPROVED" ? (
                      <Link href={`/student/classes/${c.id}`} className="text-lg font-semibold text-primary hover:underline">
                        {c.name}
                      </Link>
                    ) : (
                      <span className="text-lg font-semibold">{c.name}</span>
                    )}
                    {status === "PENDING" && (
                      <span className={`${badge} ${badgeTone.amber}`}>Chờ duyệt</span>
                    )}
                    {c.isArchived && (
                      <span className={`${badge} ${badgeTone.slate}`}>Đã lưu trữ</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5 align-middle">
                      <Avatar name={c.teacher.name} avatarUrl={c.teacher.avatarUrl} size="xs" />
                      GV {c.teacher.name}
                    </span>
                    {[c.subject?.name, c.schoolYear].filter(Boolean).length > 0 &&
                      " · " + [c.subject?.name, c.schoolYear].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <form action={leaveClass.bind(null, c.id)}>
                  <ConfirmButton
                    message={status === "PENDING" ? "Hủy yêu cầu vào lớp?" : `Rời lớp ${c.name}?`}
                    className={btnDanger}
                  >
                    {status === "PENDING" ? "Hủy yêu cầu" : "Rời lớp"}
                  </ConfirmButton>
                </form>
              </div>
            ))
          )}
        </section>
      </main>
    </>
  );
}
