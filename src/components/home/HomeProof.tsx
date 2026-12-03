// Proof from real campaigns (template 01, Đợt 2 FE v1).
//
// Model Strapi case-study CHỈ có title/slug/summary/coverUrl/industry/
// metricLabel/metricValue — KHÔNG có tên khách, KHÔNG có cờ consent,
// KHÔNG có body. Vì vậy:
// - Thẻ hiện title + industry (không có trường tên khách để hiện/ẩn).
// - Chỉ hiện 1 chỉ số có thật (metricValue + metricLabel); model chỉ có
//   1 metric nên KHÔNG bịa chỉ số thứ 2 như template minh họa.
// - Cần thêm field consent vào model case-study thì admin mới bật/tắt
//   việc hiện tên khách được — xem báo cáo Đợt 2.
// - Chưa có case study published thì empty state, không thẻ giả.
import Link from "next/link";
import type { CaseStudy } from "@/lib/types";
import { formatMetric } from "@/lib/format";
import { translate, withLocale, type Locale } from "@/lib/i18n";

function MetricBlock({ value, rawLabel, locale }: { value: number; rawLabel: string; locale: Locale }) {
  const { display, label } = formatMetric(value, rawLabel, locale);
  return (
    <div className="flex flex-col gap-1 border-t border-border pt-4">
      <span className="text-[32px] leading-10 font-extrabold text-ink tabular-nums">{display}</span>
      <span className="text-[13px] leading-[18px] text-neutral-500">{label}</span>
    </div>
  );
}

export default function HomeProof({ locale, cases }: { locale: Locale; cases: CaseStudy[] }) {
  const visible = cases.slice(0, 3);

  return (
    <section className="bg-surface">
      <div className="site-container flex flex-col gap-8 py-22">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl leading-10 font-extrabold text-ink">
            {translate(locale, "home.proofTitle")}
          </h2>
          <Link
            href={withLocale("/resources?type=case-study", locale)}
            className="text-sm font-bold text-brand hover:underline"
          >
            {translate(locale, "home.proofAll")} →
          </Link>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-xl border border-border bg-white px-5 py-8 text-center">
            <p className="text-[15px] leading-6 text-ink">
              {translate(locale, "home.proofEmpty")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => (
              <article
                key={item.slug}
                className="flex flex-col gap-4 rounded-xl border border-border bg-white p-7"
              >
                {item.industry ? (
                  <span className="self-start rounded-full bg-neutral-100 px-2.5 py-1 text-xs leading-4 font-bold text-ink">
                    {item.industry}
                  </span>
                ) : null}
                <h3 className="text-xl leading-7 font-extrabold text-ink">{item.title}</h3>
                {item.summary ? (
                  <p className="text-sm leading-5 text-neutral-500">{item.summary}</p>
                ) : null}
                {item.metricValue !== null && item.metricLabel ? (
                  <MetricBlock value={item.metricValue} rawLabel={item.metricLabel} locale={locale} />
                ) : null}
                <Link
                  href={withLocale(`/case-studies/${item.slug}`, locale)}
                  className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
                >
                  {translate(locale, "home.proofRead")} →
                </Link>
              </article>
            ))}
          </div>
        )}

        <p className="text-xs leading-4 text-neutral-500">
          {translate(locale, "home.proofSource")}
        </p>
      </div>
    </section>
  );
}
