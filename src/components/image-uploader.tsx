"use client";

import { useState } from "react";
import { MAX_IMAGE_BYTES } from "@/lib/image-validate";
import { btnSecondary } from "@/components/ui";

/** Chọn ảnh, tải lên /api/uploads, rồi đưa đường dẫn vào ô ẩn `imageUrl` của form. */
export function ImageUploader({ initialUrl }: { initialUrl?: string }) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = ""; // cho phép chọn lại cùng một file
    if (!file) return;

    setError("");
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Ảnh quá lớn (tối đa 2MB).");
      return;
    }

    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Không tải được ảnh. Hãy thử lại.");
        return;
      }
      setUrl(data.url);
    } catch {
      setError("Không tải được ảnh. Hãy kiểm tra kết nối.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium">Ảnh minh họa (không bắt buộc)</span>
      <input type="hidden" name="imageUrl" value={url} />
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Ảnh minh họa của câu hỏi" className="mb-2 max-h-56 rounded-lg border border-slate-200" />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label className={`${btnSecondary} cursor-pointer`}>
          {busy ? "Đang tải..." : url ? "Đổi ảnh" : "Chọn ảnh"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onPick}
            disabled={busy}
            className="sr-only"
          />
        </label>
        {url && (
          <button type="button" onClick={() => setUrl("")} className={btnSecondary}>
            Bỏ ảnh
          </button>
        )}
        <span className="text-sm text-slate-500">PNG, JPG hoặc WebP, tối đa 2MB.</span>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
