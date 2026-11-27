"use client";

import { useState } from "react";

/**
 * Sao chép một đoạn chữ. Truyền `path` (ví dụ "/join?code=ABC123") để sao chép
 * thành link đầy đủ theo địa chỉ trang đang mở.
 */
export function CopyButton({
  text,
  path,
  className,
  label = "Sao chép",
}: {
  text?: string;
  path?: string;
  className?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const value = path !== undefined ? `${window.location.origin}${path}` : (text ?? "");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Trình duyệt không cho ghi clipboard: người dùng vẫn chép tay được.
    }
  }

  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? "Đã chép" : label}
    </button>
  );
}
