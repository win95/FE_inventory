// Nút chia sẻ cho trang case study / bài viết (template 16) — dùng chung
// được cho trang article (news/resources detail) khi coordinator nối vào.
// LinkedIn/Facebook là link share-offsite chuẩn (mở tab mới); Copy link
// dùng navigator.clipboard, không cần effect (không setState trong effect).
"use client";

import { useState } from "react";

export default function ShareButtons({
  url,
  copyLabel,
  copiedLabel,
}: {
  /** URL tuyệt đối (canonical) của trang hiện tại. */
  url: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard không khả dụng (quyền trình duyệt) — giữ nút như cũ,
      // không hiện trạng thái giả.
    }
  }

  const pill =
    "inline-flex h-10 items-center rounded-full border border-border bg-white px-3.5 text-[13px] leading-5 font-semibold text-ink hover:border-brand hover:text-brand";
  return (
    <div className="flex flex-wrap gap-1.5">
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Share on LinkedIn"
        className={pill}
      >
        LinkedIn
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Share on Facebook"
        className={pill}
      >
        Facebook
      </a>
      <button type="button" onClick={copyLink} className={pill}>
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}
