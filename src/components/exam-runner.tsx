"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { recordTabLeaveAction, saveAnswerAction, submitAttemptAction, type SaveAnswerResult } from "@/app/actions/attempts";
import { MathHtml } from "@/components/math-html";
import { QuestionInput, type AnswerValue } from "@/components/question-input";
import { btnPrimary, btnSecondary, card } from "@/components/ui";
import { isAnswered } from "@/lib/answer-validate";
import type { AttemptView } from "@/lib/attempt-view";
import { formatPoints } from "@/lib/format";

type Pending = { payload: unknown; v: number };
type SaveState = "saved" | "saving" | "error";

const DEBOUNCE_MS = 500;
const RETRY_MS = 3000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Trang làm bài: đồng hồ theo giờ máy chủ, tự lưu từng câu (có hàng đợi và thử lại), bảng điều hướng, nộp bài. */
export function ExamRunner({ view }: { view: AttemptView }) {
  const router = useRouter();
  const { attemptId, questions } = view;

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(view.answers);
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [notice, setNotice] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);

  // ----- Hàng đợi lưu đáp án -----
  const pending = useRef(new Map<string, Pending>());
  const counter = useRef(0);
  const running = useRef<Promise<void> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const finished = useRef(false);
  const submittingRef = useRef(false);
  const unmounted = useRef(false);
  const submitRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const submitRef = useRef<(auto: boolean) => Promise<void>>(async () => {});

  const resultUrl = `/student/attempt/${attemptId}/result`;

  const scheduleRetry = useCallback(() => {
    if (retryTimer.current) return;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      void flushRef.current();
    }, RETRY_MS);
  }, []);

  const flush = useCallback((): Promise<void> => {
    if (running.current) return running.current;

    const job = (async () => {
      setSaveState("saving");
      try {
        // Gửi lần lượt từng câu; mỗi câu chỉ giữ giá trị MỚI NHẤT nên không bao giờ ghi đè bằng giá trị cũ.
        for (;;) {
          const first = pending.current.entries().next();
          if (first.done) break;
          const [questionId, entry] = first.value;

          let res: SaveAnswerResult;
          try {
            res = await saveAnswerAction(attemptId, questionId, entry.payload);
          } catch {
            // Mất mạng: giữ nguyên hàng đợi, báo cho người dùng và thử lại sau.
            setSaveState("error");
            scheduleRetry();
            return;
          }

          if (res.ok) {
            // Nếu trong lúc gửi người dùng đã đổi đáp án thì giữ lại giá trị mới để gửi tiếp.
            if (pending.current.get(questionId)?.v === entry.v) pending.current.delete(questionId);
            continue;
          }
          if (res.reason === "EXPIRED" || res.reason === "SUBMITTED") {
            finished.current = true;
            router.replace(resultUrl);
            return;
          }
          if (res.reason === "UNAUTHENTICATED") {
            setFatal("Phiên đăng nhập đã hết hạn. Hãy mở lại trang này và đăng nhập, đáp án đã lưu vẫn được giữ.");
            return;
          }
          // INVALID / NOT_FOUND: bỏ mục này để không làm kẹt cả hàng đợi.
          pending.current.delete(questionId);
          setNotice("Có một đáp án không lưu được. Hãy chọn lại câu đó.");
        }
        setSaveState("saved");
      } finally {
        running.current = null;
      }
    })();

    running.current = job;
    return job;
  }, [attemptId, resultUrl, router, scheduleRetry]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const enqueue = useCallback(
    (questionId: string, payload: unknown, debounce: boolean) => {
      pending.current.set(questionId, { payload, v: ++counter.current });
      setSaveState("saving");

      const timers = debounceTimers.current;
      const old = timers.get(questionId);
      if (old) clearTimeout(old);

      if (debounce) {
        timers.set(
          questionId,
          setTimeout(() => {
            timers.delete(questionId);
            void flush();
          }, DEBOUNCE_MS),
        );
      } else {
        timers.delete(questionId);
        void flush();
      }
    },
    [flush],
  );

  function onAnswer(question: (typeof questions)[number], payload: unknown, opts: { debounce: boolean }) {
    setNotice(null);
    setAnswers((prev) => ({
      ...prev,
      [question.id]:
        question.type === "SHORT_ANSWER"
          ? { selected: null, textAnswer: typeof payload === "string" ? payload : "" }
          : { selected: payload, textAnswer: null },
    }));
    enqueue(question.id, payload, opts.debounce);
  }

  // Có mạng trở lại thì gửi ngay phần còn trong hàng đợi.
  useEffect(() => {
    const onOnline = () => void flushRef.current();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  // Ghi nhận mỗi lần học sinh rời khỏi tab làm bài (chỉ ghi nhận để giáo viên tham khảo, không khóa bài).
  useEffect(() => {
    let last = 0;
    const onVisibility = () => {
      if (document.visibilityState !== "hidden" || finished.current) return;
      const now = Date.now();
      if (now - last < 1000) return; // một lần chuyển tab có thể phát nhiều sự kiện liên tiếp
      last = now;
      void recordTabLeaveAction(attemptId).catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [attemptId]);

  // Cảnh báo khi đóng trang lúc còn đáp án chưa gửi được.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!finished.current && (pending.current.size > 0 || saveState === "error")) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  // ----- Nộp bài -----
  const submit = useCallback(
    async (auto: boolean) => {
      if (submittingRef.current || finished.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setNotice(null);

      // Đẩy nốt phần chưa lưu trước khi nộp (tối đa vài lần thử).
      for (let i = 0; i < 5 && pending.current.size > 0; i++) {
        await flush();
        if (pending.current.size > 0) await sleep(600);
      }

      try {
        const res = await submitAttemptAction(attemptId);
        if (res.ok) {
          finished.current = true;
          router.replace(resultUrl);
          return;
        }
        if (res.reason === "UNAUTHENTICATED") {
          setFatal("Phiên đăng nhập đã hết hạn. Hãy mở lại trang này và đăng nhập, đáp án đã lưu vẫn được giữ.");
          return;
        }
        throw new Error("submit-rejected");
      } catch {
        submittingRef.current = false;
        setSubmitting(false);
        setNotice("Chưa nộp được bài, hãy kiểm tra kết nối mạng. Đáp án của bạn vẫn được giữ.");
        // Hết giờ mà nộp chưa được thì tự thử lại, nhưng dừng hẳn khi đã rời trang hoặc đã nộp xong.
        if (auto && !unmounted.current && !finished.current) {
          submitRetryTimer.current = setTimeout(() => void submitRef.current(true), RETRY_MS);
        }
      }
    },
    [attemptId, flush, resultUrl, router],
  );

  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  // ----- Đồng hồ -----
  useEffect(() => {
    // Tính độ lệch giữa đồng hồ máy chủ và đồng hồ máy học sinh. Đổi giờ máy cũng không kéo dài thêm thời gian
    // vì hạn nộp thật do máy chủ kiểm tra.
    const skew = new Date(view.serverNow).getTime() - Date.now();
    const deadline = new Date(view.deadlineAt).getTime();
    let autoFired = false;

    const tick = () => {
      const left = deadline - (Date.now() + skew);
      setRemaining(Math.max(0, left));
      if (left <= 0 && !autoFired) {
        autoFired = true;
        void submit(true);
      }
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 500);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [view.serverNow, view.deadlineAt, submit]);

  // Dọn bộ đếm khi rời trang.
  useEffect(() => {
    const timers = debounceTimers.current;
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      for (const t of timers.values()) clearTimeout(t);
      if (retryTimer.current) clearTimeout(retryTimer.current);
      if (submitRetryTimer.current) clearTimeout(submitRetryTimer.current);
    };
  }, []);

  const current = questions[index];
  const answeredFlags = questions.map((q) => {
    const a = answers[q.id];
    return isAnswered(q.type, a?.selected, a?.textAnswer ?? null);
  });
  const unanswered = answeredFlags.filter((x) => !x).length;

  function confirmSubmit() {
    const text =
      unanswered > 0
        ? `Bạn còn ${unanswered} câu chưa làm. Nộp bài ngay? Nộp rồi thì không sửa được nữa.`
        : "Nộp bài? Nộp rồi thì không sửa được nữa.";
    if (window.confirm(text)) void submit(false);
  }

  const lowTime = remaining !== null && remaining <= 5 * 60_000;
  const veryLow = remaining !== null && remaining <= 60_000;

  if (fatal) {
    return (
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
        <p role="alert" className={`${card} text-red-700`}>
          {fatal}
        </p>
      </main>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <h1 className="min-w-0 flex-1 truncate font-semibold">{view.title}</h1>
          <div className="flex items-center gap-3">
            <span
              role="status"
              className={`text-sm ${saveState === "error" ? "font-medium text-red-700" : "text-slate-500"}`}
            >
              {saveState === "saved" && "Đã lưu"}
              {saveState === "saving" && "Đang lưu..."}
              {saveState === "error" && "Chưa lưu được, đang thử lại"}
            </span>
            <span
              role="timer"
              aria-label="Thời gian còn lại"
              className={`min-w-20 rounded-lg px-3 py-1.5 text-center font-mono text-lg font-bold tabular-nums ${
                veryLow ? "bg-red-100 text-red-700" : lowTime ? "bg-amber-100 text-amber-800" : "bg-slate-100"
              }`}
            >
              {remaining === null ? "--:--" : formatClock(remaining)}
            </span>
            <button type="button" onClick={confirmSubmit} disabled={submitting} className={btnPrimary}>
              {submitting ? "Đang nộp..." : "Nộp bài"}
            </button>
          </div>
        </div>
        {lowTime && !submitting && (
          <p className={`px-4 pb-2 text-center text-sm ${veryLow ? "text-red-700" : "text-amber-800"}`} aria-live="polite">
            {veryLow ? "Chỉ còn dưới 1 phút! Bài sẽ tự nộp khi hết giờ." : "Còn dưới 5 phút."}
          </p>
        )}
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[1fr_280px]">
        <section aria-label={`Câu ${index + 1}`} className={`${card} space-y-4`}>
          {notice && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {notice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">
              Câu {index + 1} / {questions.length}
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{formatPoints(current.points)} điểm</span>
          </div>

          <div>
            <MathHtml html={current.contentHtml} />
          </div>
          {current.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.imageUrl} alt={`Hình minh họa câu ${index + 1}`} className="max-h-80 rounded-lg border border-slate-200" />
          )}

          <QuestionInput
            key={current.id}
            question={current}
            answer={answers[current.id]}
            onAnswer={(payload, opts) => onAnswer(current, payload, opts)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(marked[current.id])}
                onChange={(e) => setMarked((m) => ({ ...m, [current.id]: e.target.checked }))}
                className="size-4"
              />
              Đánh dấu để xem lại
            </label>
            <div className="flex gap-2">
              <button type="button" className={btnSecondary} disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
                ← Câu trước
              </button>
              <button
                type="button"
                className={btnSecondary}
                disabled={index === questions.length - 1}
                onClick={() => setIndex((i) => i + 1)}
              >
                Câu sau →
              </button>
            </div>
          </div>
        </section>

        <aside aria-label="Bảng câu hỏi" className={`${card} h-fit space-y-3 lg:sticky lg:top-24`}>
          <h2 className="font-semibold">Bảng câu hỏi</h2>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Câu ${i + 1}${answeredFlags[i] ? ", đã làm" : ", chưa làm"}${marked[q.id] ? ", đã đánh dấu" : ""}`}
                aria-current={i === index ? "true" : undefined}
                className={`relative flex size-11 items-center justify-center rounded-lg border text-sm font-medium ${
                  answeredFlags[i] ? "border-primary bg-primary text-white" : "border-slate-300 bg-white text-slate-700"
                } ${i === index ? "ring-2 ring-offset-2 ring-accent" : ""}`}
              >
                {i + 1}
                {marked[q.id] && <span aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full bg-amber-400 ring-2 ring-white" />}
              </button>
            ))}
          </div>
          <ul className="space-y-1 text-xs text-slate-600">
            <li className="flex items-center gap-2">
              <span className="size-3 rounded bg-primary" /> Đã làm
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded border border-slate-300" /> Chưa làm
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-amber-400" /> Đánh dấu xem lại
            </li>
          </ul>
          <p className="text-sm text-slate-600">
            Đã làm {questions.length - unanswered}/{questions.length} câu
          </p>
          <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            Hệ thống ghi nhận số lần bạn rời khỏi trang làm bài để giáo viên tham khảo.
          </p>
        </aside>
      </main>
    </>
  );
}
