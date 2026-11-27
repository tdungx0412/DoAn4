import { redirect } from "next/navigation";
import { AuthCard } from "@/components/field";
import { RegisterForm } from "@/components/register-form";
import { getCurrentUser } from "@/lib/dal";
import { homePathForRole } from "@/lib/roles";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata = { title: "Đăng ký | Luyện thi THPT" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const sp = await searchParams;
  const next = safeNextPath(Array.isArray(sp.next) ? sp.next[0] : sp.next);

  const user = await getCurrentUser();
  if (user) redirect(next ?? homePathForRole(user.role));

  return (
    <AuthCard title="Tạo tài khoản">
      <RegisterForm next={next} />
    </AuthCard>
  );
}
