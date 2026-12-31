import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ConfirmButton } from "@/components/confirm-button";
import { CopyButton } from "@/components/copy-button";
import { badge, badgeTone, btnDanger, btnPrimary, btnSecondary, card } from "@/components/ui";
import { deleteAssignment, setAssignmentActive, setLeaderboardVisible, updateAssignment } from "@/app/actions/assignments";
import { AssignmentEditForm } from "@/components/assignment-edit-form";
import { SHOW_ANSWERS_LABEL } from "@/lib/assignment-schemas";
import { assignmentStatus, STATUS_LABEL } from "@/lib/assignment-status";
import { getAssignment } from "@/lib/assignments";
import { requireRole } from "@/lib/dal";
import { formatVn, toVnInput } from "@/lib/datetime";

export const metadata = { title: "Chi tiết bài giao | Luyện thi THPT" };

export default async function AssignmentPage({ params }: PageProps<"/teacher/assignments/[id]">) {
  const { id } = await params;
  const user = await requireRole("TEACHER");
  // Chỉ trả về nếu đề của bài giao thuộc giáo viên này.
  const a = await getAssignment(user.id, id);
  if (!a) notFound();

  const status = assignmentStatus(a);
  const joinPath = `/join?code=${a.code}`;

  const rows: [string, React.ReactNode][] = [
    ["Đề thi", <Link key="e" href={`/teacher/exams/${a.exam.id}`} className="text-primary hover:underline">{a.exam.title}</Link>],
    ["Môn / số câu", `${a.exam.subject.name} · ${a.exam._count.questions} câu`],
    [
      "Giao cho",
      a.class ? (
        <Link key="c" href={`/teacher/classes/${a.class.id}`} className="text-primary hover:underline">
          Lớp {a.class.name} (chỉ thành viên đã được duyệt)
        </Link>
      ) : (
        "Mở cho mọi người có mã"
      ),
    ],
    ["Giờ mở", a.openAt ? formatVn(a.openAt) : "Mở ngay"],
    ["Giờ đóng", a.closeAt ? formatVn(a.closeAt) : "Không tự đóng"],
    ["Thời gian làm bài", `${a.durationMin} phút`],
    ["Số lần làm tối đa", String(a.maxAttempts)],
    ["Xáo trộn", [a.shuffleQuestions && "thứ tự câu", a.shuffleOptions && "thứ tự đáp án"].filter(Boolean).join(", ") || "Không"],
    ["Hiện đáp án", SHOW_ANSWERS_LABEL[a.showAnswers]],
    ["Số lượt làm", String(a._count.attempts)],
  ];

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href="/teacher/assignments" className="text-sm text-primary hover:underline">
            ← Tất cả bài giao
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{a.exam.title}</h1>
            <span className={`${badge} ${badgeTone.slate}`}>{STATUS_LABEL[status]}</span>
          </div>
        </div>

        <section aria-label="Mã tham gia" className={card}>
          <h2 className="mb-2 text-lg font-semibold">Mã tham gia</h2>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-slate-100 px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em]">{a.code}</span>
            <CopyButton text={a.code} label="Sao chép mã" className={btnSecondary} />
            <CopyButton path={joinPath} label="Sao chép link" className={btnSecondary} />
          </div>
          <p className="mt-2 break-all text-sm text-slate-600">
            Link: <span className="font-mono">{joinPath}</span>
          </p>
        </section>

        <section aria-label="Kết quả" className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <div>
            <h2 className="text-lg font-semibold">Kết quả</h2>
            <p className="text-sm text-slate-600">{a._count.attempts} lượt làm. Xem bảng điểm và thống kê từng câu.</p>
          </div>
          <Link href={`/teacher/assignments/${a.id}/results`} className={btnPrimary}>
            Xem bảng điểm
          </Link>
        </section>

        <section aria-label="Trạng thái" className={card}>
          <h2 className="mb-2 text-lg font-semibold">Đóng hoặc mở bài</h2>
          <p className="mb-3 text-sm text-slate-600">
            {a.isActive
              ? "Bài đang bật. Học sinh làm được trong khung giờ đã đặt."
              : "Bài đang tạm đóng thủ công: không học sinh nào vào làm được, dù đang trong khung giờ."}
          </p>
          <form action={setAssignmentActive.bind(null, a.id, !a.isActive)}>
            {a.isActive ? (
              <ConfirmButton message="Đóng bài này? Học sinh sẽ không vào làm được cho đến khi bạn mở lại." className={btnDanger}>
                Đóng bài
              </ConfirmButton>
            ) : (
              <button type="submit" className={btnSecondary}>
                Mở lại bài
              </button>
            )}
          </form>
        </section>

        <section aria-label="Bảng xếp hạng" className={card}>
          <h2 className="mb-2 text-lg font-semibold">Bảng xếp hạng</h2>
          <p className="mb-3 text-sm text-slate-600">
            {a.showLeaderboard
              ? "Đang hiện cho học sinh đã nộp bài: các bạn thấy top 10 và hạng của mình."
              : "Đang ẩn với học sinh."}
          </p>
          <form action={setLeaderboardVisible.bind(null, a.id, !a.showLeaderboard)}>
            <button type="submit" className={btnSecondary}>
              {a.showLeaderboard ? "Ẩn bảng xếp hạng" : "Hiện bảng xếp hạng"}
            </button>
          </form>
        </section>

        {!a.isPublic && (
          <section aria-label="Sửa thời gian" className={card}>
            <h2 className="mb-1 text-lg font-semibold">Gia hạn / sửa thời gian</h2>
            <p className="mb-4 text-sm text-slate-600">Đổi giờ mở, giờ đóng và số lần làm tối đa. Đề, lớp, thời gian làm bài và chế độ hiện đáp án không đổi được sau khi giao.</p>
            <AssignmentEditForm
              action={updateAssignment.bind(null, a.id)}
              defaults={{ openAt: a.openAt ? toVnInput(a.openAt) : "", closeAt: a.closeAt ? toVnInput(a.closeAt) : "", maxAttempts: a.maxAttempts }}
              warnReopen={status === "CLOSED" && a.showAnswers !== "NEVER"}
            />
          </section>
        )}

        <section aria-label="Cấu hình" className={card}>
          <h2 className="mb-3 text-lg font-semibold">Cấu hình</h2>
          <dl className="divide-y divide-slate-100">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
                <dt className="text-slate-600">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {!a.isPublic && (
          <section aria-label="Xóa bài giao" className={card}>
            <h2 className="mb-2 text-lg font-semibold">Xóa bài giao</h2>
            {a._count.attempts === 0 ? (
              <>
                <p className="mb-3 text-sm text-slate-600">Bài này chưa có ai làm nên xóa được. Mã tham gia sẽ không còn dùng được.</p>
                <form action={deleteAssignment.bind(null, a.id)}>
                  <ConfirmButton message="Xóa bài giao này? Không thể hoàn tác." className={btnDanger}>
                    Xóa bài giao
                  </ConfirmButton>
                </form>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Bài đã có {a._count.attempts} lượt làm nên không xóa được (sẽ mất điểm của học sinh). Hãy dùng nút &quot;Đóng bài&quot; ở trên để ngừng nhận bài.
              </p>
            )}
          </section>
        )}
      </main>
    </>
  );
}
