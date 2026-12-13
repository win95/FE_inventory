// Dải số mạng lưới (template 01 HOME-04, Đợt 2 FE v1).
//
// Số liệu thật từ snapshot Data API qua fetchSnapshotServer (guest,
// no-store) — KHÔNG copy số minh họa trong template. BE scratch chưa
// chạy thì snapshot = null → empty state gọn, không số giả.
// Nhãn lấy từ snapshot.labels khi BE trả, thiếu thì key i18n home.snapshot*.
import Link from "next/link";
import type { SnapshotResponse } from "@awing/network/data-api";
import { translateNetwork } from "@awing/network/i18n";
import { formatDate, formatNumber } from "@/lib/format";
import { translate, withLocale, type Locale } from "@/lib/i18n";

function StatCell({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-white p-6">
      <span className="text-[40px] leading-[52px] font-extrabold tracking-tight text-ink tabular-nums">
        {value}
      </span>
      <span className="text-base leading-6 font-semibold text-ink">{label}</span>
      {note ? <span className="text-[13px] leading-5 text-neutral-500">{note}</span> : null}
    </div>
  );
}

export default function HomeSnapshot({
  locale,
  snapshot,
  statsNote,
}: {
  locale: Locale;
  snapshot: SnapshotResponse | null;
  /** Ghi chú stats từ Strapi single home (nếu admin đã điền) — ưu tiên hơn chuỗi mặc định. */
  statsNote: string;
}) {
  // Nhãn BE trả chỉ có tiếng Việt → chỉ dùng ở /vi, /en rơi về key i18n
  // (trước đây /en hiện lẫn "Địa điểm", "Đối tác").
  const beLabels: Partial<Record<string, string>> = locale === "vi" ? (snapshot?.labels ?? {}) : {};

  return (
    <section className="border-y border-border bg-surface">
      <div className="site-container flex flex-col gap-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex max-w-2xl flex-col gap-2">
            <h2 className="text-3xl leading-10 font-extrabold text-ink">{translate(locale, "home.snapshotTitle")}</h2>
            <p className="text-base leading-6 text-neutral-500">
              {translate(locale, "home.snapshotSubtitle")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {snapshot?.asOf ? (
              <span className="text-[13px] leading-5 text-neutral-500">
                {translate(locale, "home.snapshotUpdated", {
                  date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, locale),
                })}
                {` · ${translate(locale, "home.snapshotWindowDays", { days: String(snapshot.window_days) })}`}
              </span>
            ) : null}
            <Link
              href={withLocale("/network", locale)}
              className="text-sm font-bold text-brand hover:underline"
            >
              {translate(locale, "home.snapshotOpenNetwork")} →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {snapshot ? (
            <>
              <StatCell
                value={`${formatNumber(snapshot.provinces_covered, locale)}/${formatNumber(snapshot.provinces_total, locale)}`}
                label={beLabels.provinces_covered ?? translateNetwork(locale, "data.provincesCovered")}
              />
              <StatCell
                value={formatNumber(snapshot.places, locale)}
                label={beLabels.places ?? translate(locale, "home.snapshotVenues")}
              />
              <StatCell
                value={
                  snapshot.views !== undefined
                    ? formatNumber(snapshot.views, locale)
                    : translate(locale, "home.metricPending")
                }
                label={beLabels.views ?? translate(locale, "home.snapshotConnections")}
                note={translateNetwork(locale, "data.perDay", { value: formatNumber(snapshot.per_day, locale) })}
              />
              <StatCell
                value={
                  snapshot.partners === null
                    ? translate(locale, "home.metricPending")
                    : formatNumber(snapshot.partners, locale)
                }
                label={beLabels.partners ?? translate(locale, "home.snapshotPartners")}
              />
            </>
          ) : (
            <>
              <StatCell value={translate(locale, "home.metricPending")} label={translateNetwork(locale, "data.provincesCovered")} />
              <StatCell value={translate(locale, "home.metricPending")} label={translate(locale, "home.snapshotVenues")} />
              <StatCell value={translate(locale, "home.metricPending")} label={translate(locale, "home.snapshotConnections")} />
              <StatCell value={translate(locale, "home.metricPending")} label={translate(locale, "home.snapshotPartners")} note={translate(locale, "home.snapshotEmpty")} />
            </>
          )}
        </div>

        <p className="text-xs leading-4 text-neutral-500">
          {statsNote || <>{translate(locale, "home.snapshotSource")}</>}
        </p>
      </div>
    </section>
  );
}
