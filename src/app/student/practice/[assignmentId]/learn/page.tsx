import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { PracticeLearner } from "@/components/practice-learner";
import { card } from "@/components/ui";
import { requireRole } from "@/lib/dal";
import { getLearnSession, learnDenyMessage } from "@/lib/learn";

export const metadata = { title: "Luyện từng câu | Luyện thi THPT" };

export default async function LearnPage({ params }: PageProps<"/student/practice/[assignmentId]/learn">) {
  const { assignmentId } = await params;
  const user = await requireRole("STUDENT");
  const session = await getLearnSession(user.id, assignmentId);

  return (
    <>
      <AppHeader name={user.name} role={user.role} />
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-8">
        {session.kind === "denied" ? (
          <div className={`${card} space-y-3`}>
            <h1 className="text-xl font-bold">Luyện từng câu</h1>
            <p className="text-slate-700">{learnDenyMessage(session.reason)}</p>
            <Link href="/student/practice" className="text-sm text-primary hover:underline">
              ← Về kho đề luyện tập
            </Link>
          </div>
        ) : (
          <>
            <div>
              <p className="text-sm text-slate-600">Luyện từng câu</p>
              <h1 className="text-2xl font-bold">{session.title}</h1>
            </div>
            <PracticeLearner session={session} />
          </>
        )}
      </main>
    </>
  );
}
