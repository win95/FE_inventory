// Thẻ "Related case studies" (template 16) — lưới 3 thẻ, dùng lại được
// cho trang article khi có dữ liệu liên quan. Chỉ hiện dữ liệu thật:
// tiêu đề + ngành + chỉ số duy nhất của case study (nếu có).
import Link from "next/link";
import { formatMetric } from "@/lib/format";
import { withLocale, type Locale } from "@/lib/i18n";
import type { CaseStudy } from "@/lib/types";

export default function RelatedCaseStudies({
  items,
  locale,
  title,
}: {
  items: CaseStudy[];
  locale: Locale;
  /** Tiêu đề H2 do trang truyền (đã dịch theo locale). */
  title: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 className="text-2xl leading-8 font-extrabold text-ink">{title}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <Link
            key={c.slug}
            href={withLocale(`/case-studies/${c.slug}`, locale)}
            className="flex flex-col gap-2 rounded-xl border border-border bg-white p-5 no-underline hover:border-brand"
          >
            <span className="text-xs font-bold tracking-wide text-[#0249da] uppercase">AWING Network</span>
            <span className="text-[17px] leading-6 font-bold text-ink">{c.title}</span>
            {c.industry ? <span className="text-sm leading-5 text-neutral-500">{c.industry}</span> : null}
            {c.metricLabel && c.metricValue !== null ? (
              <span className="text-sm leading-5 font-semibold text-ink">
                {(() => {
                  const m = formatMetric(c.metricValue, c.metricLabel, locale);
                  return `${m.display} ${m.label}`;
                })()}
              </span>
            ) : null}
          </Link>
        ))}
      </div>
    </section>
  );
}
