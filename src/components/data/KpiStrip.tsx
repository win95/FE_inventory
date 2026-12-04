// Dải KPI nổi trên bản đồ (hero kiểu Cloudflare Radar) theo bảng chuẩn
// tran 2026-12-04 15:32 (mục 1–5) — nguồn snapshot views-centric:
// 1. Lượt tiếp cận (views + growth_pct) — chỉ lead+, guest thấy thẻ khóa
//    (snapshot của guest không có views, KHÔNG fetch nội dung khóa);
// 2. Trung bình/ngày + /phút = dòng phụ của thẻ views
//    (per_minute = per_day / 1440, BE tính sẵn — mục 10 không cần API);
// 3. Địa điểm phủ sóng (places + places_prev);
// 4. Đối tác hạ tầng (partners + partners_prev, null khi cửa sổ ≠
//    30/90/365 → hiện "—");
// 5. Số tỉnh phủ sóng (provinces_covered/provinces_total, vd "34/34").
// Khi chưa tải xong thì hiện skeleton thay vì chữ "Đang tải...". Không
// tương tác (pointer-events do DataDashboard tắt) để kéo/zoom bản đồ
// bên dưới vẫn được.

"use client";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import type {
  MetaResponse,
  SnapshotResponse,
} from "@/lib/data-api";
import { formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";
import { LockIcon } from "./LockedCard";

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
  locked,
}: {
  label: string;
  value: string;
  sub?: string;
  /** % thay đổi so với kỳ trước (snapshot.growth_pct — BE tính sẵn). */
  change?: number | null;
  locked?: boolean;
}) {
  const { t } = useLocale();
  return (
    <div className="rounded-xl border border-[#222222] bg-[#141414]/80 p-3 backdrop-blur min-w-[148px] shrink-0 snap-start sm:min-w-0">
      <p className="text-[11px] text-neutral-500">
        {locked ? (
          <LockIcon className="mr-1 inline h-3 w-3 align-[-1px] text-neutral-400" />
        ) : null}
        {label}
        {locked ? ` · ${t("data.locked")}` : null}
      </p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-neutral-100">
        {value}
        {change !== undefined ? <ChangePill value={change} /> : null}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] text-neutral-500">{sub}</p> : null}
    </div>
  );
}

export default function KpiStrip({
  meta,
  snapshot,
}: {
  meta: MetaResponse | null;
  snapshot: SnapshotResponse | null;
}) {
  const { locale, t } = useLocale();
  const metaLabel = (key: string): string | undefined =>
    meta?.metrics.find((m) => m.key === key)?.label;
  const prevSub = (prev: number | null): string | undefined =>
    prev === null
      ? undefined
      : `${t("data.prevPeriod")}: ${formatNumber(prev, locale)}`;

  if (!snapshot) {
    return (
      <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto max-sm:pointer-events-auto sm:grid sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-[68px] w-[148px] shrink-0 snap-start bg-neutral-800/70 sm:w-full"
          />
        ))}
      </div>
    );
  }

  const viewsLabel =
    snapshot.labels.views ?? metaLabel("views") ?? "Views";
  const placesLabel =
    snapshot.labels.places ?? metaLabel("places") ?? t("data.metric");
  const partnersLabel =
    snapshot.labels.partners ?? metaLabel("partners") ?? t("data.metric");

  return (
    <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto max-sm:pointer-events-auto sm:grid sm:grid-cols-2 xl:grid-cols-4">
      {snapshot.views !== undefined ? (
        <KpiCard
          label={viewsLabel}
          value={formatNumber(snapshot.views, locale)}
          sub={`${t("data.perDay", { value: formatNumber(snapshot.per_day, locale) })} · ${t("data.perMinute", { value: formatNumber(snapshot.per_minute, locale, 2) })}`}
          change={snapshot.growth_pct}
        />
      ) : (
        <KpiCard
          label={viewsLabel}
          value="—"
          sub={t("data.lockedViews")}
          locked
        />
      )}
      <KpiCard
        label={placesLabel}
        value={formatNumber(snapshot.places, locale)}
        sub={prevSub(snapshot.places_prev)}
      />
      <KpiCard
        label={partnersLabel}
        value={
          snapshot.partners === null
            ? "—"
            : formatNumber(snapshot.partners, locale)
        }
        sub={prevSub(snapshot.partners_prev)}
      />
      <KpiCard
        label={t("data.provincesCovered")}
        value={`${formatNumber(snapshot.provinces_covered, locale)}/${formatNumber(snapshot.provinces_total, locale)}`}
      />
    </div>
  );
}
