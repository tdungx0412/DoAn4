"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useActionState } from "react";
import { readQuestionFileAction } from "@/app/actions/question-import";
import { inputClass } from "@/components/field";
import { alertError, btnPrimary } from "@/components/ui";

// Chỉ tải phần xem trước (kèm KaTeX) khi đã đọc xong file Word/PDF, không tải cùng trang.
const DocImportPreview = dynamic(() => import("@/components/doc-import-preview").then((m) => m.DocImportPreview), {
  loading: () => <p className="text-sm text-slate-600">Đang tải phần xem trước…</p>,
});

export function QuestionImportForm({ subjects }: { subjects: { id: string; name: string }[] }) {
  const [fileState, action, pending] = useActionState(readQuestionFileAction, undefined);
  const state = fileState?.kind === "excel" ? fileState.result : undefined;

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="subjectId" className="mb-1 block text-sm font-medium">
            Môn của các câu hỏi trong file
          </label>
          <select id="subjectId" name="subjectId" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              Chọn môn
            </option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="file" className="mb-1 block text-sm font-medium">
            File Excel, Word hoặc PDF (Excel tối đa 1 MB; Word, PDF tối đa 4 MB)
          </label>
          <input
            id="file"
            name="file"
            type="file"
            required
            accept=".xlsx,.docx,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
            className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5`}
          />
        </div>

        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "Đang đọc file..." : "Đọc file"}
        </button>

        {fileState?.kind === "error" && (
          <p role="alert" className={alertError}>
            {fileState.message}{" "}
            {fileState.needLogin && (
              <Link href="/login?next=%2Fteacher%2Fquestions%2Fimport" className="font-semibold underline">
                Đăng nhập lại
              </Link>
            )}
          </p>
        )}

        {state?.fatal && (
          <p role="alert" className={alertError}>
            {state.fatal}
          </p>
        )}

        {state?.ok && (
          <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-green-800">
            Đã nhập <strong>{state.imported}</strong> câu hỏi.{" "}
            <Link href="/teacher/questions" className="font-medium underline">
              Xem ngân hàng câu hỏi
            </Link>
          </p>
        )}

        {state?.errors && (
          <div role="alert" className="space-y-3 rounded-lg bg-red-50 p-4">
            <p className="font-medium text-red-800">
              File còn {state.errorCount} dòng chưa hợp lệ nên chưa có câu nào được lưu. Hãy sửa trong file Excel rồi tải lên lại.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-red-200 text-red-900">
                    <th className="w-20 py-1.5 pr-3 font-medium">Dòng</th>
                    <th className="py-1.5 font-medium">Lỗi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-100 align-top text-red-900">
                  {state.errors.map((e) => (
                    <tr key={e.row}>
                      <td className="py-2 pr-3 font-semibold">{e.row}</td>
                      <td className="py-2">
                        <ul className="list-inside list-disc space-y-0.5">
                          {e.messages.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {state.errorCount !== undefined && state.errorCount > state.errors.length && (
              <p className="text-sm text-red-800">Chỉ hiện {state.errors.length} dòng lỗi đầu tiên. Sửa xong sẽ thấy các dòng còn lại.</p>
            )}
          </div>
        )}
      </form>
      {fileState?.kind === "preview" && <DocImportPreview key={fileState.id} subjectId={fileState.subjectId} preview={fileState.preview} />}
    </div>
  );
}
