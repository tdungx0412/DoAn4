"use client";

import { useState } from "react";

export function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Trình duyệt không cho ghi clipboard: người dùng vẫn chép tay được.
    }
  }

  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? "Đã chép" : "Sao chép"}
    </button>
  );
}
