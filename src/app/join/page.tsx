import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { inputClass } from "@/components/field";
import { StartAttemptForm } from "@/components/start-attempt-form";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { STATUS_LABEL } from "@/lib/assignment-status";
import { getJoinInfo } from "@/lib/attempts";
import { getCurrentUser } from "@/lib/dal";
import { formatVn } from "@/lib/datetime";
import { limiter, RULES, tooManyMessage } from "@/lib/rate-limit";
import { withNext } from "@/lib/safe-redirect";

export const metadata = { title: "Vào bài | Luyện thi THPT" };

export default async function JoinPage({ searchParams }: PageProps<"/join">) {
  const sp = await searchParams;
  const code = (Array.isArray(sp.code) ? sp.code[0] : sp.code) ?? "";
  const user = await getCurrentUser();

  if (!user) {
    // Sau khi đăng nhập hoặc đăng ký xong, quay lại đúng trang này (kèm mã bài nếu có).
    const back = `/join${code.trim() ? `?code=${encodeURIComponent(code.trim().slice(0, 12))}` : ""}`;
    return (
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-10">
        <div className={`${card} w-full max-w-md space-y-4 text-center`}>
          <h1 className="text-2xl font-bold">Vào bài thi</h1>
          <p className="text-slate-600">Bạn cần đăng nhập bằng tài khoản học sinh để làm bài.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href={withNext("/login", back)} className={btnPrimary}>
              Đăng nhập
            </Link>
            <Link href={withNext("/register", back)} className={btnSecondary}>
              Đăng ký
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (user.role !== "STUDENT") {
    return (
      <>
        <AppHeader name={user.name} role={user.role} />
        <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
          <p className={`${card} text-slate-700`}>
            Tài khoản giáo viên không làm bài được. Hãy dùng tài khoản học sinh, hoặc xem trước đề trong mục Đề thi.
          </p>
        </main>
      </>
    );
  }

  // Chống dò mã bài: tra mã sai quá nhiều lần thì phải đợi (dùng chung bộ đếm với nhập mã lớp).
  const guessKey = `code-guess:${user.id}`;
  // Ghi nhận lần tra ngay lúc kiểm tra (xem RateLimiter.consume); mã có thật thì hoàn lại.
  const gate = code.trim() !== "" ? limiter.consume(guessKey, RULES.codeGuess) : null;
  const throttled = gate?.blocked ?? false;
  const info = code.trim() && !throttled ? await getJoinInfo(user.id, code) : null;
  if (gate && info && info.kind !== "not-found") limiter.release(guessKey, gate.ticket);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-xl flex-1 space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Vào bài thi</h1>

        <form method="get" className={`${card} space-y-3`}>
          <label htmlFor="code" className="block text-sm font-medium">
            Nhập mã bài do giáo viên cung cấp
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="code"
              name="code"
              defaultValue={code}
              required
              maxLength={12}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="Ví dụ: K7P2QX"
              className={`${inputClass} font-mono uppercase tracking-widest sm:max-w-xs`}
            />
            <button type="submit" className={btnPrimary}>
              Tìm bài
            </button>
          </div>
        </form>

        {throttled && (
          <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
            {tooManyMessage(gate?.retryAfterMs ?? 0)}
          </p>
        )}

        {info?.kind === "not-found" && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-700">
            Không tìm thấy bài nào với mã này. Hãy kiểm tra lại mã.
          </p>
        )}

        {info?.kind === "blocked" && (
          <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
            {info.message}{" "}
            <Link href="/student/classes" className="font-medium underline">
              Vào lớp bằng mã lớp
            </Link>
          </p>
        )}

        {info?.kind === "ready" && (
          <section aria-label="Thông tin bài" className={`${card} space-y-4`}>
            <div>
              <h2 className="text-xl font-semibold">{info.title}</h2>
              <p className="text-sm text-slate-600">
                {info.subjectName}
                {info.className ? ` · Lớp ${info.className}` : ""}
              </p>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              {(
                [
                  ["Số câu", String(info.questionCount)],
                  ["Thời gian làm bài", `${info.durationMin} phút`],
                  ["Số lần làm", `${info.attemptsUsed}/${info.maxAttempts} lần đã dùng`],
                  ["Giờ mở", info.openAt ? formatVn(info.openAt) : "Đã mở"],
                  ["Giờ đóng", info.closeAt ? formatVn(info.closeAt) : "Không giới hạn"],
                  ["Trạng thái", STATUS_LABEL[info.status]],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            {info.canStart ? (
              <>
                {!info.resumeAttemptId && (
                  <p className="text-sm text-slate-600">
                    Khi bấm bắt đầu, đồng hồ {info.durationMin} phút chạy ngay và bài sẽ tự nộp khi hết giờ. Đáp án được lưu mỗi khi bạn chọn.
                  </p>
                )}
                <StartAttemptForm
                  assignmentId={info.assignmentId}
                  label={info.resumeAttemptId ? "Làm tiếp bài đang dở" : "Bắt đầu làm bài"}
                />
              </>
            ) : (
              <p role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-amber-900">
                {info.denyMessage}
              </p>
            )}
          </section>
        )}
      </main>
    </>
  );
}
