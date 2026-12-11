"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { confirmDocImportAction } from "@/app/actions/question-import";
import { inputClass } from "@/components/field";
import { MathText } from "@/components/math-text";
import { btnPrimary, btnSecondary } from "@/components/ui";
import type { ConfirmResult, DocPreview } from "@/lib/doc-import/import-service";
import { escapeDollar } from "@/lib/doc-import/to-rows";
import { flagLevel, LETTERS, type DocFlag, type Letter, type ParsedDocQuestion } from "@/lib/doc-import/types";

const FLAG_TEXT: Record<DocFlag, string> = {
  no_answer:
    'Không tìm thấy đáp án (không có phương án nào được tô màu, gạch chân hay in đậm riêng, cũng không có dòng "Đáp án"). Hãy chọn đáp án hoặc bỏ chọn câu này.',
  answer_conflict: "Các cách ghi đáp án trong file chỉ ra các đáp án khác nhau. Hãy chọn đáp án đúng hoặc bỏ chọn câu này.",
  missing_options: "Không đọc được đủ 4 phương án A, B, C, D nên không nhập được. Hãy sửa trong file rồi tải lại.",
  unsupported_type: "Chỉ nhập được câu chọn 1 đáp án (A, B, C, D). Câu Đúng/Sai hoặc trả lời ngắn hãy nhập bằng Excel hoặc soạn tay.",
  too_long:
    "Câu quá dài (nội dung tối đa 5000 ký tự, mỗi phương án tối đa 1000 ký tự) nên không nhập được. Có thể phần chữ cuối đề đã bị dính vào câu này; hãy sửa trong file rồi tải lại.",
  layout_fixed: 'Hệ thống đã tự sửa cách trình bày (chữ cái phương án nằm cuối dòng, hoặc ký tự thừa như "Aa."). Hãy xem lại các phương án.',
  has_math: "Câu có công thức của Word, phần công thức không đọc được. Hãy sửa lại câu sau khi nhập.",
  has_image: "Câu có hình ảnh, hình không được nhập. Hãy thêm hình sau khi nhập nếu cần.",
  has_dollar: "Câu có ký hiệu $, được giữ nguyên là chữ (không phải công thức).",
  duplicate_bank: "Câu này đã có trong ngân hàng của bạn (cùng môn). Nếu chọn, hệ thống dùng lại câu cũ, không tạo câu mới.",
  duplicate_file: "Câu này trùng hệt một câu trước đó trong file nên được bỏ qua.",
};

/** Câu được phép chọn: đọc đủ 4 phương án, không có cờ chặn và không trùng câu khác trong file. */
const selectable = (q: ParsedDocQuestion) =>
  q.options !== null && !q.flags.some((f) => flagLevel(f) === "block") && !q.flags.includes("duplicate_file");
/** Chọn sẵn: được phép chọn và chưa có trong ngân hàng. */
const preselected = (q: ParsedDocQuestion) => selectable(q) && !q.flags.includes("duplicate_bank");
const needsReview = (q: ParsedDocQuestion) => q.flags.some((f) => flagLevel(f) === "red");
const stripExtension = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .trim()
    .slice(0, 150);

type Outcome = ConfirmResult & { needLogin?: boolean };

export function DocImportPreview({ subjectId, preview }: { subjectId: string; preview: DocPreview }) {
  const pathname = usePathname();
  const { questions } = preview;
  const [chosen, setChosen] = useState<boolean[]>(() => questions.map(preselected));
  const [answers, setAnswers] = useState<(Letter | null)[]>(() =>
    // Câu đã có trong ngân hàng được dùng lại nguyên vẹn: hiện (và gửi) đáp án đã lưu.
    questions.map((q) => (q.bankAnswer !== undefined ? q.bankAnswer : q.answer)),
  );
  const [createExam, setCreateExam] = useState(true);
  const [examTitle, setExamTitle] = useState(() => stripExtension(preview.fileName));
  const [onlyReview, setOnlyReview] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [pending, startTransition] = useTransition();

  const counts = useMemo(() => {
    const ready = questions.filter((q, i) => selectable(q) && answers[i] !== null && !q.flags.includes("duplicate_bank")).length;
    const review = questions.filter((q, i) => selectable(q) && needsReview(q) && answers[i] === null).length;
    const picked = chosen.filter(Boolean).length;
    const missingAnswer = questions.filter((_, i) => chosen[i] && answers[i] === null).length;
    return { ready, review, picked, missingAnswer };
  }, [questions, chosen, answers]);

  const visible = questions.map((q, i) => ({ q, i })).filter(({ q }) => !onlyReview || q.flags.length > 0);

  const setAll = (value: boolean) => setChosen(questions.map((q) => value && selectable(q)));

  const submit = () => {
    setOutcome(null);
    const items = questions.flatMap((q, i) =>
      chosen[i] && q.options && answers[i]
        ? [
            {
              number: q.number,
              content: q.content,
              options: q.options,
              answer: answers[i]!,
            },
          ]
        : [],
    );
    startTransition(async () => {
      try {
        setOutcome(
          await confirmDocImportAction({
            subjectId,
            fileName: preview.fileName,
            createExam,
            examTitle,
            items,
          }),
        );
      } catch {
        setOutcome({
          ok: false,
          message: "Không gửi được lên máy chủ. Hãy kiểm tra mạng rồi bấm lại.",
        });
      }
    });
  };

  if (outcome?.ok) {
    return (
      <div role="status" className="space-y-2 rounded-lg bg-green-50 px-4 py-3 text-green-800">
        <p>
          Đã nhập <strong>{outcome.created}</strong> câu mới
          {outcome.reused > 0 && (
            <>
              , dùng lại <strong>{outcome.reused}</strong> câu đã có
            </>
          )}
          {outcome.examId && (
            <>
              ; đã tạo đề <strong>{outcome.examTitle}</strong> ({outcome.created + outcome.reused} câu, tổng 10 điểm)
            </>
          )}
          .
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {outcome.examId && (
            <Link href={`/teacher/exams/${outcome.examId}`} className="font-medium underline">
              Mở đề vừa tạo
            </Link>
          )}
          <Link href="/teacher/questions" className="font-medium underline">
            Xem ngân hàng câu hỏi
          </Link>
        </p>
      </div>
    );
  }

  const disabled = pending || counts.picked === 0 || counts.missingAnswer > 0 || (createExam && examTitle.trim().length < 2);

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Xem trước</h2>
        <p className="text-slate-700">
          Đã đọc <strong>{questions.length}</strong> câu từ &quot;
          {preview.fileName}&quot; · {counts.ready} câu sẵn sàng
          {counts.review > 0 && <span className="font-medium text-red-700"> · {counts.review} câu cần chọn đáp án</span>}
        </p>
        <p className="text-sm text-slate-600">Chưa có câu nào được lưu. Kiểm tra đáp án, bỏ chọn câu không muốn nhập rồi bấm nút ở cuối trang.</p>
      </div>

      {preview.warnings.map((w) => (
        <p key={w} role="alert" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {w}
        </p>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setAll(true)} className={btnSecondary}>
          Chọn tất cả
        </button>
        <button type="button" onClick={() => setAll(false)} className={btnSecondary}>
          Bỏ chọn tất cả
        </button>
        <label className="ml-1 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyReview} onChange={(e) => setOnlyReview(e.target.checked)} className="size-4" />
          Chỉ hiện câu có ghi chú
        </label>
      </div>

      <ol className="space-y-3">
        {visible.map(({ q, i }) => {
          const red = selectable(q) && needsReview(q) && answers[i] === null;
          const blocked = q.options === null;
          return (
            <li
              key={i}
              className={`rounded-xl p-4 ring-1 ${red ? "bg-red-50/40 ring-red-300" : blocked ? "bg-slate-50 ring-slate-200" : "bg-white ring-slate-200"}`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  aria-label={`Chọn câu ${q.number}`}
                  checked={chosen[i]}
                  disabled={!selectable(q)}
                  onChange={(e) => setChosen((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                  className="mt-1 size-5 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="break-words">
                    <span className="font-semibold">Câu {q.number}. </span>
                    <MathText text={escapeDollar(q.content)} className="inline" />
                  </div>
                  {q.options && (
                    <ul className="space-y-1 text-sm">
                      {LETTERS.map((l) => (
                        <li
                          key={l}
                          className={`break-words rounded-md px-2 py-1 ${answers[i] === l ? "bg-green-50 font-medium text-green-900 ring-1 ring-green-300" : ""}`}
                        >
                          <span className="font-semibold">{l}. </span>
                          <MathText text={escapeDollar(q.options![l])} className="inline" />
                        </li>
                      ))}
                    </ul>
                  )}
                  {q.options && (
                    <label className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">Đáp án đúng</span>
                      <select
                        aria-label={`Đáp án câu ${q.number}`}
                        value={answers[i] ?? ""}
                        disabled={q.bankAnswer !== undefined}
                        onChange={(e) => {
                          const v = (e.target.value || null) as Letter | null;
                          setAnswers((a) => a.map((x, j) => (j === i ? v : x)));
                        }}
                        className={`${inputClass} w-auto min-w-24`}
                      >
                        <option value="">Chưa chọn</option>
                        {LETTERS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {q.bankAnswer !== undefined && q.answer !== null && q.answer !== q.bankAnswer && (
                    <p className="text-sm text-amber-800">
                      File ghi đáp án {q.answer}, nhưng câu đã lưu trong ngân hàng có đáp án {q.bankAnswer ?? "?"}. Nếu chọn câu này, hệ thống dùng
                      câu đã lưu (đáp án {q.bankAnswer ?? "?"}). Muốn đổi đáp án, hãy sửa câu trong ngân hàng câu hỏi.
                    </p>
                  )}
                  {q.flags.length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {q.flags.map((f) => {
                        const level = flagLevel(f);
                        // Cờ đỏ hết tác dụng khi giáo viên đã chọn đáp án.
                        if (level === "red" && answers[i] !== null) return null;
                        const tone = level === "red" || level === "block" ? "text-red-700" : level === "yellow" ? "text-amber-800" : "text-slate-600";
                        return (
                          <li key={f} className={tone}>
                            {FLAG_TEXT[f]}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          );
        })}
        {visible.length === 0 && <li className="text-slate-600">Không có câu nào có ghi chú.</li>}
      </ol>

      <div className="space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={createExam} onChange={(e) => setCreateExam(e.target.checked)} className="size-5" />
          <span className="font-medium">Tạo luôn đề thi từ các câu đã chọn (chia đều 10 điểm)</span>
        </label>
        {createExam && (
          <div>
            <label htmlFor="examTitle" className="mb-1 block text-sm font-medium">
              Tên đề
            </label>
            <input id="examTitle" value={examTitle} maxLength={150} onChange={(e) => setExamTitle(e.target.value)} className={inputClass} />
          </div>
        )}
        {counts.missingAnswer > 0 && (
          <p className="text-sm text-red-700">
            Còn {counts.missingAnswer} câu được chọn nhưng chưa có đáp án. Hãy chọn đáp án hoặc bỏ chọn các câu đó.
          </p>
        )}
        <button type="button" onClick={submit} disabled={disabled} className={btnPrimary}>
          {pending ? "Đang lưu..." : `Nhập ${counts.picked} câu`}
        </button>
      </div>

      {outcome && !outcome.ok && (
        <div role="alert" className="space-y-2 rounded-lg bg-red-50 p-4 text-sm text-red-800">
          <p className="font-medium">{outcome.message}</p>
          {outcome.needLogin && (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold underline">
              Đăng nhập lại
            </Link>
          )}
          {outcome.errors && (
            <ul className="list-inside list-disc space-y-0.5">
              {outcome.errors.map((e) => (
                <li key={`${e.number}-${e.messages.join()}`}>
                  Câu {e.number}: {e.messages.join(" ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
