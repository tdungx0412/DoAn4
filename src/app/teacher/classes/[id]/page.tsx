import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { ClassForm } from "@/components/class-form";
import { ConfirmButton } from "@/components/confirm-button";
import { CopyButton } from "@/components/copy-button";
import { badge, badgeTone, btnDanger, btnSecondary, card } from "@/components/ui";
import {
  approveMember,
  regenerateJoinCode,
  removeMember,
  setClassArchived,
  updateClass,
} from "@/app/actions/classes";
import { getTeacherClass, listSubjects } from "@/lib/classes";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Chi tiết lớp | Luyện thi THPT" };

export default async function TeacherClassPage({ params }: PageProps<"/teacher/classes/[id]">) {
  const { id } = await params;
  const user = await requireRole("TEACHER");
  // Chỉ trả về nếu là lớp của giáo viên này; lớp của người khác hiện như không tồn tại.
  const [cls, subjects] = await Promise.all([getTeacherClass(user.id, id), listSubjects()]);
  if (!cls) notFound();

  const pending = cls.members.filter((m) => m.status === "PENDING");
  const approved = cls.members.filter((m) => m.status === "APPROVED");

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href="/teacher/classes" className="text-sm text-primary hover:underline">
            ← Tất cả lớp
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{cls.name}</h1>
            {cls.isArchived && (
              <span className={`${badge} ${badgeTone.slate}`}>Đã lưu trữ</span>
            )}
          </div>
          <p className="text-sm text-slate-600">
            {[cls.subject?.name, cls.schoolYear].filter(Boolean).join(" · ") || "Chưa gắn môn, năm học"}
          </p>
        </div>

        <section aria-label="Mã lớp" className={card}>
          <h2 className="mb-2 text-lg font-semibold">Mã lớp</h2>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-slate-100 px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em]">
              {cls.joinCode}
            </span>
            <CopyButton text={cls.joinCode} className={btnSecondary} />
            <form action={regenerateJoinCode.bind(null, cls.id)}>
              <ConfirmButton
                message="Đặt lại mã lớp? Mã cũ sẽ không dùng được nữa (học sinh đã vào lớp không bị ảnh hưởng)."
                className={btnSecondary}
              >
                Đặt lại mã
              </ConfirmButton>
            </form>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {cls.joinEnabled && !cls.isArchived
              ? cls.autoApprove
                ? "Học sinh nhập mã sẽ vào lớp ngay."
                : "Học sinh nhập mã sẽ chờ bạn duyệt."
              : "Hiện lớp không nhận thành viên mới."}
          </p>
        </section>

        {pending.length > 0 && (
          <section aria-label="Chờ duyệt" className={card}>
            <h2 className="mb-3 text-lg font-semibold">Chờ duyệt ({pending.length})</h2>
            <ul className="divide-y divide-slate-100">
              {pending.map((m) => (
                <li key={m.student.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar name={m.student.name} avatarUrl={m.student.avatarUrl} />
                    <span>
                      <span className="block font-medium">{m.student.name}</span>
                      <span className="block text-sm text-slate-500">{m.student.email}</span>
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <form action={approveMember.bind(null, cls.id, m.student.id)}>
                      <button type="submit" className={btnSecondary}>
                        Duyệt
                      </button>
                    </form>
                    <form action={removeMember.bind(null, cls.id, m.student.id)}>
                      <button type="submit" className={btnDanger}>
                        Từ chối
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Bảng điểm lớp" className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-lg font-semibold">Bảng điểm lớp</h2>
            <p className="text-sm text-slate-600">Điểm từng học sinh ở tất cả bài giao cho lớp, kèm điểm trung bình.</p>
          </div>
          <Link href={`/teacher/classes/${cls.id}/results`} className={btnSecondary}>
            Xem bảng điểm lớp
          </Link>
        </section>

        <section aria-label="Thành viên" className={card}>
          <h2 className="mb-3 text-lg font-semibold">Học sinh trong lớp ({approved.length})</h2>
          {approved.length === 0 ? (
            <p className="text-slate-600">Chưa có học sinh nào. Hãy gửi mã lớp cho học sinh.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {approved.map((m) => (
                <li key={m.student.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar name={m.student.name} avatarUrl={m.student.avatarUrl} />
                    <span>
                      <span className="block font-medium">{m.student.name}</span>
                      <span className="block text-sm text-slate-500">{m.student.email}</span>
                    </span>
                  </span>
                  <form action={removeMember.bind(null, cls.id, m.student.id)}>
                    <ConfirmButton
                      message={`Xóa ${m.student.name} khỏi lớp? Điểm các bài đã làm vẫn được giữ lại.`}
                      className={btnDanger}
                    >
                      Xóa khỏi lớp
                    </ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Cài đặt lớp" className={card}>
          <h2 className="mb-4 text-lg font-semibold">Cài đặt lớp</h2>
          <ClassForm
            action={updateClass.bind(null, cls.id)}
            subjects={subjects}
            submitLabel="Lưu thay đổi"
            defaults={{
              name: cls.name,
              schoolYear: cls.schoolYear ?? "",
              subjectId: cls.subject?.id ?? "",
              autoApprove: cls.autoApprove,
              joinEnabled: cls.joinEnabled,
            }}
          />
        </section>

        <section aria-label="Lưu trữ lớp" className={card}>
          <h2 className="mb-2 text-lg font-semibold">{cls.isArchived ? "Khôi phục lớp" : "Lưu trữ lớp"}</h2>
          <p className="mb-3 text-sm text-slate-600">
            {cls.isArchived
              ? "Khôi phục để dùng lại lớp. Lớp sẽ vẫn tắt nhận thành viên cho đến khi bạn bật lại ở phần cài đặt."
              : "Lớp lưu trữ không nhận học sinh mới và không giao bài mới, nhưng vẫn xem được kết quả cũ."}
          </p>
          <form action={setClassArchived.bind(null, cls.id, !cls.isArchived)}>
            {cls.isArchived ? (
              <button type="submit" className={btnSecondary}>
                Khôi phục lớp
              </button>
            ) : (
              <ConfirmButton message="Lưu trữ lớp này?" className={btnDanger}>
                Lưu trữ lớp
              </ConfirmButton>
            )}
          </form>
        </section>
      </main>
    </>
  );
}
