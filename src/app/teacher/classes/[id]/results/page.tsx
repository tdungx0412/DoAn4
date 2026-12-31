import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Avatar } from "@/components/avatar";
import { btnPrimary, card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { formatPoints } from "@/lib/format";
import { getClassResults } from "@/lib/gradebook";

export const metadata = { title: "Bảng điểm lớp | Luyện thi THPT" };

export default async function ClassResultsPage({ params }: PageProps<"/teacher/classes/[id]/results">) {
  const { id } = await params;
  const user = await requireRole("TEACHER");

  // Chỉ trả về nếu lớp thuộc giáo viên này.
  const data = await getClassResults(user.id, id);
  if (!data) notFound();
  const { class: cls, columns, book } = data;

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <div>
          <Link href={`/teacher/classes/${cls.id}`} className="text-sm text-primary hover:underline">
            ← Chi tiết lớp
          </Link>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">Bảng điểm lớp {cls.name}</h1>
              <p className="text-sm text-slate-600">
                {[cls.subject?.name, cls.schoolYear].filter(Boolean).join(" · ") || "Chưa gắn môn, năm học"} · {book.rows.length} học sinh · {columns.length} bài giao
              </p>
            </div>
            {columns.length > 0 && book.rows.length > 0 && (
              <a href={`/teacher/classes/${cls.id}/export`} download className={btnPrimary}>
                Tải Excel
              </a>
            )}
          </div>
        </div>

        {columns.length === 0 ? (
          <p className={`${card} text-slate-600`}>
            Lớp này chưa có bài giao nào. Hãy{" "}
            <Link href="/teacher/assignments/new" className="text-primary hover:underline">
              giao bài cho lớp
            </Link>
            .
          </p>
        ) : book.rows.length === 0 ? (
          <p className={`${card} text-slate-600`}>Lớp chưa có học sinh nào được duyệt.</p>
        ) : (
          <section aria-label="Bảng điểm lớp" className={card}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="sticky left-0 bg-white py-2 pr-3 font-medium">Học sinh</th>
                    {columns.map((c) => (
                      <th key={c.id} className="px-2 py-2 text-center font-medium">
                        <Link href={`/teacher/assignments/${c.id}/results`} className="text-primary hover:underline">
                          {c.title}
                        </Link>
                      </th>
                    ))}
                    <th className="px-2 py-2 text-center font-medium">Điểm TB</th>
                    <th className="px-2 py-2 text-center font-medium">Đã làm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {book.rows.map((r) => (
                    <tr key={r.student.id}>
                      <td className="sticky left-0 bg-white py-3 pr-3">
                        <span className="flex items-center gap-2">
                          <Avatar name={r.student.name} avatarUrl={r.student.avatarUrl} size="sm" />
                          <span>
                            <span className="block font-medium">{r.student.name}</span>
                            <span className="block text-xs text-slate-500">{r.student.email}</span>
                          </span>
                        </span>
                      </td>
                      {r.cells.map((cell, i) => (
                        <td key={columns[i].id} className="px-2 py-3 text-center">
                          {cell === null ? <span className="text-slate-400">—</span> : <span className="font-semibold">{formatPoints(cell)}</span>}
                        </td>
                      ))}
                      <td className="px-2 py-3 text-center text-base font-bold">{r.average === null ? "—" : formatPoints(r.average)}</td>
                      <td className="px-2 py-3 text-center text-slate-600">
                        {r.doneCount}/{columns.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 font-semibold">
                    <td className="sticky left-0 bg-white py-3 pr-3">Trung bình từng bài</td>
                    {book.columnAverages.map((avg, i) => (
                      <td key={columns[i].id} className="px-2 py-3 text-center">
                        {avg === null ? "—" : formatPoints(avg)}
                      </td>
                    ))}
                    <td />
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Mỗi ô là điểm cao nhất của học sinh ở bài đó. Bài chưa làm hiện dấu — và không được tính là 0 điểm vào điểm trung bình.
            </p>
          </section>
        )}
      </main>
    </>
  );
}
