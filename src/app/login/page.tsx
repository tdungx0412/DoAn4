import { redirect } from "next/navigation";
import { AuthCard } from "@/components/field";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/dal";
import { homePathForRole } from "@/lib/roles";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata = { title: "Đăng nhập | Luyện thi THPT" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNextPath(Array.isArray(sp.next) ? sp.next[0] : sp.next);

  const user = await getCurrentUser();
  if (user) redirect(next ?? homePathForRole(user.role));

  return (
    <AuthCard title="Đăng nhập" subtitle="Chào mừng quay lại. Đăng nhập để vào lớp và làm bài.">
      <LoginForm next={next} />
    </AuthCard>
  );
}
