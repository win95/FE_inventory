// Khối bị khóa theo tầng (R2-2): hiện ổ khóa + mở LeadForm đã có
// (LeadDialog qua LeadContext) — FE chỉ ẩn/hiện, server đã enforce.
// Nội dung bị khóa KHÔNG fetch (không gọi endpoint rồi giấu).

"use client";

import { useOpenLead } from "../LeadContext";
import { useLocale } from "../LocaleProvider";

/** Icon ổ khóa nhỏ dùng chung cho các chỗ khóa (thẻ KPI, thẻ số trang
    tỉnh, chip gợi ý trên bản đồ) — cùng SVG với LockedCard. */
export function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className ?? "h-4 w-4"}
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export default function LockedCard({
  title,
  message,
  source,
  dark,
}: {
  title: string;
  message: string;
  /** source ghi lại CTA nào đã mở form (vd. "data-overview-venue-type"). */
  source: string;
  /** Biến thể nền tối cho trang /data Radar (mặc định sáng). */
  dark?: boolean;
}) {
  const openLead = useOpenLead();
  const { t } = useLocale();
  return (
    <section
      className={`rounded-xl border border-dashed p-6 text-center ${
        dark
          ? "border-neutral-700 bg-neutral-900/60"
          : "border-gray-300 bg-gray-50"
      }`}
    >
      <LockIcon
        className={`mx-auto h-8 w-8 ${dark ? "text-neutral-500" : "text-gray-400"}`}
      />
      <h2
        className={`mt-3 text-base font-semibold ${dark ? "text-neutral-100" : "text-gray-900"}`}
      >
        {title} · {t("data.locked")}
      </h2>
      <p
        className={`mx-auto mt-1 max-w-md text-sm ${dark ? "text-neutral-400" : "text-gray-600"}`}
      >
        {message}
      </p>
      <button
        type="button"
        onClick={() => openLead(source)}
        className="mt-4 rounded-full bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800"
      >
        {t("data.unlockCta")}
      </button>
    </section>
  );
}
