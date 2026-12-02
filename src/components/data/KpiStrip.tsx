// Dải KPI nổi trên bản đồ (hero kiểu Cloudflare Radar): 4 số chính +
// views/connections_per_venue cho lead+. Khi chưa tải xong thì hiện
// skeleton thay vì chữ "Đang tải...". Không tương tác (pointer-events
// do DataDashboard tắt) để kéo/zoom bản đồ bên dưới vẫn được.

"use client";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import type {
  DataTier,
  MetaResponse,
  SnapshotResponse,
} from "@/lib/data-api";
import { formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";

function ChangePill({ value }: { value: number | null }) {
  const { locale, t } = useLocale();
  if (value === null) return null;
  const up = value > 0;
  const flat = value === 0;
  return (
    <span
      title={t("data.vsPrevPeriod")}
      className={`ml-1.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
        flat
          ? "bg-neutral-800 text-neutral-400"
          : up
            ? "bg-green-500/15 text-green-300"
            : "bg-red-500/15 text-red-300"
      }`}
    >
      {up ? "+" : ""}
      {formatNumber(value, locale, 1)}%
    </span>
  );
}

function KpiCard({
  label,
  value,
  sub,
  change,
}: {
  label: string;
  value: string;
  sub?: string;
  /** % thay đổi so với kỳ trước (snapshot.growth_pct — BE tính sẵn). */
  change?: number | null;
}) {
  return (
    <div className="rounded-xl border border-[#222222] bg-[#141414]/80 p-3 backdrop-blur min-w-[148px] shrink-0 snap-start sm:min-w-0">
      <p className="text-[11px] text-neutral-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-neutral-100">
        {value}
        {change !== undefined ? <ChangePill value={change} /> : null}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] text-neutral-500">{sub}</p> : null}
    </div>
  );
}

export default function KpiStrip({
  tier,
  meta,
  snapshot,
}: {
  tier: DataTier;
  meta: MetaResponse | null;
  snapshot: SnapshotResponse | null;
}) {
  const { locale, t } = useLocale();
  const metaLabel = (key: string): string | undefined =>
    meta?.metrics.find((m) => m.key === key)?.label;

  if (!snapshot) {
    return (
      <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto max-sm:pointer-events-auto sm:grid sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-[68px] w-[148px] shrink-0 snap-start bg-neutral-800/70 sm:w-full"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto max-sm:pointer-events-auto sm:grid sm:grid-cols-3 xl:grid-cols-6">
      <KpiCard
        label={snapshot.labels.connections ?? t("data.metric")}
        value={formatNumber(snapshot.connections, locale)}
        sub={`${t("data.perDay", { value: formatNumber(snapshot.per_day, locale) })} · ${t("data.perMinute", { value: formatNumber(snapshot.per_minute, locale, 2) })}`}
        change={snapshot.growth_pct}
      />
      <KpiCard
        label={snapshot.labels.venues ?? t("data.metric")}
        value={formatNumber(snapshot.venues, locale)}
      />
      <KpiCard
        label={snapshot.labels.partners ?? t("data.metric")}
        value={formatNumber(snapshot.partners, locale)}
      />
      <KpiCard
        label={t("data.provincesCovered")}
        value={`${formatNumber(snapshot.provinces_covered, locale)}/34`}
      />
      {tier !== "guest" ? (
        <>
          <KpiCard
            label={snapshot.labels.views ?? metaLabel("views") ?? "Views"}
            value={formatNumber(snapshot.views, locale)}
          />
          <KpiCard
            label={metaLabel("connections_per_venue") ?? "Connections/venue"}
            value={formatNumber(
              snapshot.venues > 0
                ? snapshot.connections / snapshot.venues
                : 0,
              locale,
              1,
            )}
          />
        </>
      ) : null}
    </div>
  );
}
