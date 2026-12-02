// Dải số mạng lưới (template 01 HOME-04, Đợt 2 FE v1).
//
// Số liệu thật từ snapshot Data API qua fetchSnapshotServer (guest,
// no-store) — KHÔNG copy số minh họa trong template. BE scratch chưa
// chạy thì snapshot = null → empty state gọn, không số giả.
// Nhãn lấy từ snapshot.labels khi BE trả, thiếu thì key i18n home.snapshot*.
import Link from "next/link";
import type { SnapshotResponse } from "@/lib/data-api";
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
  return (
    <section className="border-y border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-16 sm:px-6">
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

        {snapshot ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCell
              value={`${formatNumber(snapshot.provinces_covered, locale)}/34`}
              label={snapshot.labels.provinces_covered ?? translate(locale, "data.provincesCovered")}
            />
            <StatCell
              value={formatNumber(snapshot.venues, locale)}
              label={snapshot.labels.venues ?? translate(locale, "home.snapshotVenues")}
            />
            <StatCell
              value={formatNumber(snapshot.connections, locale)}
              label={snapshot.labels.connections ?? translate(locale, "home.snapshotConnections")}
              note={translate(locale, "data.perDay", { value: formatNumber(snapshot.per_day, locale) })}
            />
            <StatCell
              value={formatNumber(snapshot.partners, locale)}
              label={snapshot.labels.partners ?? translate(locale, "home.snapshotPartners")}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-white px-5 py-8 text-center">
            <p className="text-[15px] leading-6 text-ink">
              {translate(locale, "home.snapshotEmpty")}
            </p>
          </div>
        )}

        <p className="text-xs leading-4 text-neutral-500">
          {statsNote || <>{translate(locale, "home.snapshotSource")}</>}
        </p>
      </div>
    </section>
  );
}
