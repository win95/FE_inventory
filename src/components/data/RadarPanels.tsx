// Panel dưới trang /network Radar — theo bảng chuẩn tran 2026-12-04 15:32:
// - Mục 9: timeline views (area + kỳ trước) + chế độ "phút" (mục 10:
//   chỉ chia giá trị hiển thị cho 1440, KHÔNG gọi API mới).
// - Mục 7: Top 10 tỉnh từ B4 (rank tính lại từ tổng views cửa sổ).
// - Mục 11: donut loại địa điểm (breakdown by=venue_type, metric=views).
// - B1 (mục 8): chart Lượt tiếp cận theo miền (Bắc/Trung/Nam + tỉ lệ).
// - B3 (mục 12): Top đối tác hạ tầng.
// Guest: views MỞ cho mọi tầng từ 2026-12-07 (tran đảo quyết định khóa
// 2026-12-04 CHỈ với metric views): trend / miền / Top tỉnh (B4) /
// top đối tác (B3) fetch + hiện cho guest như lead (clamp
// 30 ngày phía server). Chỉ donut loại địa điểm (venue_type = lead)
// vẫn LockedCard cho guest.

"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DataTable } from "./charts";
import LockedCard from "./LockedCard";
import TopRows from "./TopRows";
import { CHART_PALETTE } from "./charts";
import type {
  BreakdownResponse,
  DataTier,
  MetaResponse,
  SnapshotResponse,
  TimeseriesResponse,
  TopPartnersResponse,
  TopProvincesResponse,
} from "@/lib/data-api";
import { formatCompact, formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";

const AXIS_TICK = {
  fill: "#a3a3a3",
  fontSize: 11,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
};
const TOOLTIP_STYLE = {
  backgroundColor: "#171717",
  border: "1px solid #404040",
  borderRadius: 8,
  fontSize: 12,
  color: "#e5e5e5",
} as const;

/** Số lớn kiểu Radar ở đầu panel — số liệu thật của panel, không bịa. */
function PanelHero({ value, unit, sub }: { value: string; unit?: string; sub?: string }) {
  return (
    <div className="mt-2">
      <p className="text-4xl font-bold tracking-tight text-neutral-100 tabular-nums">
        {value}
        {unit ? <span className="ml-2 text-xl font-semibold text-neutral-400">{unit}</span> : null}
      </p>
      {sub ? <p className="mt-1 text-xs text-neutral-500">{sub}</p> : null}
    </div>
  );
}

function RadarPanel({
  title,
  subtitle,
  hero,
  className,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  hero?: React.ReactNode;
  className?: string;
  table: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useLocale();
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={`rounded-xl border border-[#222222] bg-[#141414]/70 p-4 ${className ?? ""}`}>
      <h2 className="text-sm font-semibold text-neutral-100">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p> : null}
      {hero}
      <div className="mt-3">{children}</div>
      <button
        type="button"
        onClick={() => setShowTable((v) => !v)}
        aria-expanded={showTable}
        className="mt-3 text-xs font-medium text-green-400 underline underline-offset-2 hover:text-green-300"
      >
        {showTable ? t("data.hideTable") : t("data.showTable")}
      </button>
      {showTable ? <div className="mt-2">{table}</div> : null}
    </section>
  );
}

/** Số ngày trong cửa sổ from→to (để tính TB/ngày ở panel miền). */
function windowDays(from: string, to: string): number {
  const days =
    Math.round(
      (new Date(`${to}T00:00:00Z`).getTime() -
        new Date(`${from}T00:00:00Z`).getTime()) /
        86400000,
    ) + 1;
  return days > 0 ? days : 1;
}

export default function RadarPanels({
  tier,
  meta,
  snapshot,
  trend,
  topProvinces,
  venueTypes,
  venueTypeError,
  regionBd,
  regionError,
  topPartners,
  chartRef,
  onSelectProvinceByCode,
}: {
  tier: DataTier;
  meta: MetaResponse | null;
  snapshot: SnapshotResponse | null;
  trend: TimeseriesResponse | null;
  topProvinces: TopProvincesResponse | null;
  venueTypes: BreakdownResponse | null;
  venueTypeError: string | null;
  regionBd: BreakdownResponse | null;
  regionError: string | null;
  topPartners: TopPartnersResponse | null;
  chartRef: React.RefObject<HTMLDivElement | null>;
  /** Bấm 1 hàng Top tỉnh → bay tới tỉnh đó + mở panel chi tiết. */
  onSelectProvinceByCode?: (code: string) => void;
}) {
  const { locale, t } = useLocale();
  // Mục 10 — chế độ "phút" của biểu đồ thời gian: chỉ chia giá trị
  // hiển thị cho 1440 (snapshot.per_minute đã là phép chia này).
  const [trendPerMinute, setTrendPerMinute] = useState(false);

  const totalTopViews = useMemo(
    () => (topProvinces?.provinces ?? []).reduce((s, p) => s + p.views, 0),
    [topProvinces],
  );

  // Hero kiểu Radar: số lớn đầu mỗi panel, tính từ dữ liệu thật đã có.
  const trendTotal = useMemo(
    () => (trend?.points ?? []).reduce((s, p) => s + p.value, 0),
    [trend],
  );
  // % thay đổi chỉ tính trên điểm có kỳ trước (điểm đầu cửa sổ thường chưa có prev).
  const trendChangePct = useMemo(() => {
    const paired = (trend?.points ?? []).filter((p) => p.prev_value !== null);
    if (paired.length === 0) return null;
    const total = paired.reduce((s, p) => s + p.value, 0);
    const prev = paired.reduce((s, p) => s + (p.prev_value ?? 0), 0);
    return prev > 0 ? ((total - prev) / prev) * 100 : null;
  }, [trend]);
  const topByViews = <T extends { views: number }>(rows: T[]): T | null =>
    rows.length ? rows.reduce((a, b) => (b.views > a.views ? b : a)) : null;
  const topProvince = useMemo(
    () => topByViews(topProvinces?.provinces ?? []),
    [topProvinces],
  );
  const topRegion = useMemo(() => {
    const rows = regionBd?.rows ?? [];
    return rows.length ? rows.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  }, [regionBd]);
  const topVenueType = useMemo(() => {
    const rows = venueTypes?.rows ?? [];
    return rows.length ? rows.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  }, [venueTypes]);
  const topPartner = useMemo(
    () => topByViews(topPartners?.partners ?? []),
    [topPartners],
  );
  const timelineData = (trend?.points ?? []).map((p) => ({
    label: p.period.slice(5),
    value: trendPerMinute ? p.value / 1440 : p.value,
    prevValue:
      p.prev_value !== null
        ? trendPerMinute
          ? p.prev_value / 1440
          : p.prev_value
        : null,
  }));

  const regionDays = regionBd ? windowDays(regionBd.from, regionBd.to) : 30;
  // Nhãn cột lấy từ API (data_labels) — không hardcode nhãn metric.
  const placesLabel =
    snapshot?.labels.places ??
    meta?.metrics.find((m) => m.key === "places")?.label ??
    t("data.filterVenueType");
  const viewsLabel =
    snapshot?.labels.views ??
    meta?.metrics.find((m) => m.key === "views")?.label ??
    t("data.metric");
  const partnersLabel =
    snapshot?.labels.partners ??
    meta?.metrics.find((m) => m.key === "partners")?.label ??
    t("data.metric");

  return (
    <div className="border-t border-dashed border-[#222222] bg-[#0f0f0f] px-3 py-4">
      {snapshot ? (
        <p className="font-mono text-xs text-neutral-500">
          {t("data.updatedAt", {
            date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, locale),
          })}
          {snapshot.clamped ? ` · ${t("data.clampedNote")}` : ""}
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {trend ? (
          <div ref={chartRef} className="lg:col-span-2">
            <RadarPanel
              title={t("data.trendTitle")}
              subtitle={trend.label}
              hero={
                <PanelHero
                  value={
                    trendChangePct !== null
                      ? `${trendChangePct >= 0 ? "+" : ""}${formatNumber(trendChangePct, locale, 1)}%`
                      : formatCompact(trendTotal, locale)
                  }
                  sub={
                    trendChangePct !== null
                      ? `${t("data.prevPeriod")} · ${t("data.total")}: ${formatNumber(trendTotal, locale)}`
                      : `${trend.from} → ${trend.to}`
                  }
                />
              }
              table={
                <DataTable
                  dark
                  caption={t("data.tableCaption", { title: t("data.trendTitle") })}
                  columns={[t("data.filterTime"), trend.label, t("data.prevPeriod")]}
                  rows={trend.points.map((p) => [
                    p.period,
                    formatNumber(
                      trendPerMinute ? p.value / 1440 : p.value,
                      locale,
                      trendPerMinute ? 2 : 0,
                    ),
                    p.prev_value !== null
                      ? formatNumber(
                          trendPerMinute ? p.prev_value / 1440 : p.prev_value,
                          locale,
                          trendPerMinute ? 2 : 0,
                        )
                      : "—",
                  ])}
                />
              }
            >
              <div
                className="mb-2 flex gap-1"
                role="group"
                aria-label={t("data.trendTitle")}
              >
                {(
                  [
                    [false, t("data.trendModeDay")],
                    [true, t("data.trendModeMinute")],
                  ] as const
                ).map(([perMinute, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={trendPerMinute === perMinute}
                    onClick={() => setTrendPerMinute(perMinute)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      trendPerMinute === perMinute
                        ? "border-green-500 bg-green-500/15 text-green-300"
                        : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={timelineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#262626" vertical={false} />
                  <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                    tickFormatter={(v: number) => formatCompact(v, locale)}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={{ color: "#e5e5e5" }}
                    formatter={(v: unknown, name: string | number | undefined) => [
                      formatNumber(typeof v === "number" ? v : 0, locale, trendPerMinute ? 2 : 0),
                      name === "value" ? trend.label : t("data.prevPeriod"),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#4ade80"
                    strokeWidth={2}
                    fill="#22c55e"
                    fillOpacity={0.15}
                  />
                  <Line
                    type="monotone"
                    dataKey="prevValue"
                    stroke="#737373"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
              {trend.note ? <p className="mt-2 text-xs text-neutral-500">{trend.note}</p> : null}
              {trend.clamped ? (
                <p className="mt-1 text-xs text-amber-400">{t("data.clampedNote")}</p>
              ) : null}
            </RadarPanel>
          </div>
        ) : null}

        {topProvinces ? (
          <RadarPanel
            title={t("data.topProvincesTitle")}
            subtitle={t("data.topProvincesSubtitle")}
            hero={
              topProvince ? (
                <PanelHero
                  value={formatCompact(topProvince.views, locale)}
                  sub={`#1 ${topProvince.province_name} · ${
                    totalTopViews > 0
                      ? `${formatNumber((topProvince.views * 100) / totalTopViews, locale, 1)}%`
                      : "—"
                  }`}
                />
              ) : undefined
            }
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.topProvincesTitle") })}
                columns={[
                  t("data.rank"),
                  t("data.province"),
                  viewsLabel,
                  placesLabel,
                  t("data.topCategories"),
                ]}
                rows={topProvinces.provinces.slice(0, 10).map((p) => [
                  String(p.rank),
                  p.province_name,
                  formatNumber(p.views, locale),
                  formatNumber(p.places, locale),
                  p.top_categories ?? "—",
                ])}
              />
            }
          >
            <TopRows
              rows={topProvinces.provinces.slice(0, 10).map((p) => ({
                label: p.province_name,
                value: p.views,
                sharePct:
                  totalTopViews > 0 ? (p.views * 100) / totalTopViews : null,
                color: "#4ade80",
                code: p.province_code,
              }))}
              onSelect={(row) =>
                onSelectProvinceByCode?.(row.code ?? row.label)
              }
            />
            {topProvinces.note ? (
              <p className="mt-2 text-xs text-neutral-500">{topProvinces.note}</p>
            ) : null}
          </RadarPanel>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {regionError ? (
          <section className="rounded-xl border border-red-900/50 bg-red-950/30 p-4">
            <h2 className="text-sm font-semibold text-neutral-100">{t("data.regionTitle")}</h2>
            <p className="mt-2 text-sm text-red-300">{regionError}</p>
          </section>
        ) : regionBd ? (
          <RadarPanel
            title={t("data.regionTitle")}
            subtitle={regionBd.label}
            hero={
              topRegion ? (
                <PanelHero
                  value={`${formatNumber(topRegion.share_pct, locale, 1)}%`}
                  sub={`${topRegion.label} · ${formatNumber(topRegion.value, locale)} ${regionBd.label}`}
                />
              ) : undefined
            }
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.regionTitle") })}
                columns={[
                  t("data.dimRegion"),
                  regionBd.label,
                  t("data.avgPerDay"),
                  placesLabel,
                  t("data.province"),
                  t("data.share"),
                ]}
                rows={regionBd.rows.map((r) => [
                  r.label,
                  formatNumber(r.value, locale),
                  formatNumber(r.value / regionDays, locale, 1),
                  formatNumber(r.places, locale),
                  formatNumber(r.provinces ?? 0, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
              />
            }
          >
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                layout="vertical"
                data={regionBd.rows.map((r) => ({
                  label: r.label,
                  value: r.value,
                }))}
                margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#262626" horizontal={false} />
                <XAxis
                  type="number"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatCompact(v, locale)}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(v: unknown) => [
                    formatNumber(typeof v === "number" ? v : 0, locale),
                    regionBd.label,
                  ]}
                />
                <Bar dataKey="value" fill="#4ade80" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
            <TopRows
              rows={regionBd.rows.map((r, i) => ({
                label: r.label,
                value: r.value,
                sharePct: r.share_pct,
                color: CHART_PALETTE[i % CHART_PALETTE.length],
              }))}
            />
            {regionBd.note ? (
              <p className="mt-2 text-xs text-neutral-500">{regionBd.note}</p>
            ) : null}
          </RadarPanel>
        ) : null}

        {tier === "guest" ? (
          <LockedCard
            dark
            title={t("data.venueTypeTitle")}
            message={t("data.lockedVenueType")}
            source="data-overview-venue-type"
          />
        ) : venueTypeError ? (
          <section className="rounded-xl border border-red-900/50 bg-red-950/30 p-4">
            <h2 className="text-sm font-semibold text-neutral-100">{t("data.venueTypeTitle")}</h2>
            <p className="mt-2 text-sm text-red-300">{venueTypeError}</p>
          </section>
        ) : venueTypes ? (
          <RadarPanel
            title={t("data.venueTypeTitle")}
            subtitle={venueTypes.label}
            hero={
              topVenueType ? (
                <PanelHero
                  value={`${formatNumber(topVenueType.share_pct, locale, 1)}%`}
                  sub={`${topVenueType.label} · ${formatNumber(topVenueType.value, locale)} ${venueTypes.label}`}
                />
              ) : undefined
            }
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.venueTypeTitle") })}
                columns={[
                  t("data.filterVenueType"),
                  venueTypes.label,
                  placesLabel,
                  t("data.share"),
                ]}
                rows={venueTypes.rows.map((r) => [
                  r.label,
                  formatNumber(r.value, locale),
                  formatNumber(r.places, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
              />
            }
          >
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(v: unknown, name: string | number | undefined) => [
                    formatNumber(typeof v === "number" ? v : 0, locale),
                    name,
                  ]}
                />
                <Pie
                  data={venueTypes.rows.map((r) => ({
                    label: r.label,
                    value: r.value,
                  }))}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                >
                  {venueTypes.rows.map((r, i) => (
                    <Cell key={r.label} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <TopRows
              rows={venueTypes.rows.map((r, i) => ({
                label: r.label,
                value: r.value,
                sharePct: r.share_pct,
                color: CHART_PALETTE[i % CHART_PALETTE.length],
              }))}
            />
            {venueTypes.note ? (
              <p className="mt-2 text-xs text-neutral-500">{venueTypes.note}</p>
            ) : null}
          </RadarPanel>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">

        {topPartners ? (
          <RadarPanel
            title={t("data.topPartnersTitle")}
            subtitle={`${t("data.topPartnersSubtitle")} · ${formatDate(topPartners.as_of, locale)}`}
            hero={
              topPartner ? (
                <PanelHero
                  value={formatCompact(topPartner.views, locale)}
                  sub={`#1 ${topPartner.workspace_name} · ${formatNumber(topPartner.places, locale)} ${placesLabel.toLowerCase()}`}
                />
              ) : undefined
            }
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.topPartnersTitle") })}
                columns={[
                  t("data.rank"),
                  partnersLabel,
                  viewsLabel,
                  placesLabel,
                ]}
                rows={topPartners.partners.map((p) => [
                  String(p.rank),
                  p.workspace_name,
                  formatNumber(p.views, locale),
                  formatNumber(p.places, locale),
                ])}
              />
            }
          >
            {topPartners.partners.length === 0 ? (
              <p className="text-sm text-neutral-400">{t("data.noDataNote")}</p>
            ) : (
              <ol className="space-y-2.5">
                {topPartners.partners.map((p) => (
                  <li key={p.workspace_id} className="text-xs">
                    <div className="flex items-center gap-2.5 px-1 py-1">
                      <span className="w-4 shrink-0 text-right font-mono text-neutral-500">
                        {p.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-neutral-300">
                        {p.workspace_name}
                        {p.workspace_class ? (
                          <span className="ml-2 rounded-full bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-400">
                            {p.workspace_class}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-right tabular-nums text-neutral-100">
                        <span className="font-semibold">
                          {formatNumber(p.views, locale)}
                        </span>{" "}
                        <span className="text-neutral-500">
                          · {formatNumber(p.places, locale)}{" "}
                          {placesLabel.toLowerCase()}
                        </span>
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {topPartners.note ? (
              <p className="mt-2 text-xs text-neutral-500">{topPartners.note}</p>
            ) : null}
          </RadarPanel>
        ) : null}

      </div>
    </div>
  );
}
