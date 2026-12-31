import { redirect } from "next/navigation";
import { AuthCard } from "@/components/field";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { getCurrentUser } from "@/lib/dal";
import { homePathForRole } from "@/lib/roles";

export const metadata = { title: "Quên mật khẩu | Luyện thi THPT" };

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathForRole(user.role));

  return (
    <AuthCard title="Quên mật khẩu" subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.">
      <ForgotPasswordForm />
    </AuthCard>
  );
}
