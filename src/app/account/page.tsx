import { AppHeader } from "@/components/app-header";
import { AvatarForm, PasswordForm, ProfileForm } from "@/components/account-forms";
import { card } from "@/components/ui";
import { requireUser } from "@/lib/dal";

export const metadata = { title: "Tài khoản | Luyện thi THPT" };

const ROLE_LABEL = { TEACHER: "Giáo viên", STUDENT: "Học sinh", ADMIN: "Quản trị" } as const;

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Tài khoản của tôi</h1>

        <section aria-label="Ảnh đại diện" className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold">Ảnh đại diện</h2>
          <AvatarForm name={user.name} avatarUrl={user.avatarUrl} />
        </section>

        <section aria-label="Thông tin" className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold">Thông tin</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-600">Email đăng nhập</dt>
              <dd className="font-medium">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-600">Vai trò</dt>
              <dd className="font-medium">{ROLE_LABEL[user.role]}</dd>
            </div>
          </dl>
          <ProfileForm name={user.name} />
        </section>

        <section aria-label="Đổi mật khẩu" className={`${card} space-y-4`}>
          <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
          <PasswordForm />
          <p className="text-xs text-slate-500">
            Đổi mật khẩu không đăng xuất các thiết bị khác đang mở; những phiên đó hết hạn sau tối đa 7 ngày kể từ lúc đăng nhập.
          </p>
        </section>
      </main>
    </>
  );
}
