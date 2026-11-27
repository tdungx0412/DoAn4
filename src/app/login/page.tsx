import { redirect } from "next/navigation";
import { AuthCard } from "@/components/field";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/dal";
import { homePathForRole } from "@/lib/roles";

export const metadata = { title: "Đăng nhập | Luyện thi THPT" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathForRole(user.role));

  return (
    <AuthCard title="Đăng nhập">
      <LoginForm />
    </AuthCard>
  );
}
