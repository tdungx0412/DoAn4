import { redirect } from "next/navigation";
import { AuthCard } from "@/components/field";
import { RegisterForm } from "@/components/register-form";
import { getCurrentUser } from "@/lib/dal";
import { homePathForRole } from "@/lib/roles";

export const metadata = { title: "Đăng ký | Luyện thi THPT" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathForRole(user.role));

  return (
    <AuthCard title="Tạo tài khoản">
      <RegisterForm />
    </AuthCard>
  );
}
