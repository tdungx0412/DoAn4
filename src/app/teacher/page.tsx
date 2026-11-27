import { AppHeader } from "@/components/app-header";
import { requireRole } from "@/lib/dal";

export const metadata = { title: "Giáo viên | Luyện thi THPT" };

export default async function TeacherHome() {
  const user = await requireRole("TEACHER");

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-bold">Xin chào, {user.name}</h1>
        <p className="mt-2 text-slate-600">
          Khu vực giáo viên. Các chức năng quản lý lớp, soạn câu hỏi và giao bài sẽ được thêm ở các giai đoạn sau.
        </p>
      </main>
    </>
  );
}
