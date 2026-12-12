// Explorer trong trang /data Radar (P3) — tái dụng logic trang explorer
// cũ (R2-2, FE 58): chọn chỉ số (từ /v1/meta), chiều breakdown, kiểu
// biểu đồ (line/bar/donut/table); mục khóa hiện ổ khóa + mở LeadForm,
// nội dung khóa KHÔNG fetch. Trình bày lại bằng Recharts + dark theme.

"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
import { Lock } from "lucide-react";
import { filterQuery, type DataFilterValues } from "./DataFilters";
import { CHART_PALETTE, DataTable } from "./charts";
import LockedCard from "./LockedCard";
import type {
  BreakdownResponse,
  DataTier,
  MetaResponse,
  TimeseriesResponse,
} from "@/lib/data-api";
import {
  fetchBreakdown,
  fetchTimeseries,
} from "@/lib/data-api";
import { formatCompact, formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";

const TIER_RANK: Record<DataTier, number> = { guest: 0, lead: 1, account: 2 };
const DIMENSIONS = ["venue_type", "province", "region", "industry", "format"] as const;
type Dimension = (typeof DIMENSIONS)[number];
type ChartType = "line" | "bar" | "donut" | "table";

const DIM_LABEL_KEYS = {
  venue_type: "data.dimVenueType",
  province: "data.dimProvince",
  region: "data.dimRegion",
  industry: "data.dimIndustry",
  format: "data.dimFormat",
} as const;

const AXIS_TICK = { fill: "#a3a3a3", fontSize: 11 };
const TOOLTIP_STYLE = {
  backgroundColor: "#171717",
  border: "1px solid #404040",
  borderRadius: 8,
  fontSize: 12,
  color: "#e5e5e5",
} as const;

export default function RadarExplorer({
  tier,
  meta,
  filters,
  onSelectProvinceByCode,
}: {
  tier: DataTier;
  meta: MetaResponse | null;
  filters: DataFilterValues;
  /** Bấm hàng tỉnh (by=province): chọn + lọc toàn bộ (phương án B). */
  onSelectProvinceByCode?: (code: string) => void;
}) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  const [breakdown, setBreakdown] = useState<BreakdownResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Metric mặc định: views (chỉ còn nguồn từ ACM — connections trả rỗng + note). Khóa theo meta.min_tier của BE (views mở cho guest từ 2026-12-07 nên chip views không còn khóa; connections_per_venue vẫn khóa với guest).
  const metric = searchParams.get("metric") ?? "views";
  const by = (searchParams.get("by") ?? "province") as Dimension;
  const chart = (searchParams.get("chart") ?? "line") as ChartType;

  const metricLocked = (minTier: string): boolean =>
    TIER_RANK[tier] < (minTier === "lead" ? 1 : 0);
  const dimLocked = (dim: Dimension): boolean => {
    if (dim === "venue_type") return tier === "guest";
    if (dim === "industry" || dim === "format") return tier !== "account";
    return false;
  };

  const setParam = (patch: { metric?: string; by?: Dimension; chart?: ChartType }) => {
    const next = new URLSearchParams(searchParams.toString());
    // Link cũ selected= gộp về province=/culture=, app không ghi lại.
    const legacyRaw = next.get("selected");
    if (legacyRaw) {
      const dash = legacyRaw.indexOf("-");
      const kind = dash > 0 ? legacyRaw.slice(0, dash) : "";
      const id = dash > 0 ? legacyRaw.slice(dash + 1) : "";
      next.delete("selected");
      if (kind === "province" && id) {
        next.set("province", id);
        next.delete("culture");
        next.delete("transport");
      } else if (kind === "culture" && id) {
        next.set("culture", id);
      } else {
        next.delete("province");
      }
    }
    if (patch.metric !== undefined) next.set("metric", patch.metric);
    if (patch.by !== undefined) next.set("by", patch.by);
    if (patch.chart !== undefined) next.set("chart", patch.chart);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (!meta) return;
    const metricMeta = meta.metrics.find((m) => m.key === metric);
    if (!metricMeta || metricLocked(metricMeta.min_tier)) return;
    if (chart !== "line" && dimLocked(by)) return;
    const { from, to } = filterQuery(filters);
    let cancelled = false;
    (async () => {
      try {
        if (chart === "line") {
          const ts = await fetchTimeseries({
            metric,
            from,
            to,
            region: filters.region || undefined,
            province: filters.province || undefined,
            venue_type: filters.venue_type || undefined,
            granularity: filters.days <= 30 ? "day" : filters.days <= 90 ? "week" : "month",
          });
          if (!cancelled) {
            setTrend(ts);
            setBreakdown(null);
            setError(null);
          }
        } else {
          const bd = await fetchBreakdown({
            metric,
            by,
            from,
            to,
            region: filters.region || undefined,
            province: filters.province || undefined,
            venue_type: filters.venue_type || undefined,
          });
          if (!cancelled) {
            setBreakdown(bd);
            setTrend(null);
            setError(null);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : t("data.loadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, metric, by, chart, filters]);

  const metricMeta = meta?.metrics.find((m) => m.key === metric);
  const isMetricLocked = metricMeta ? metricLocked(metricMeta.min_tier) : false;
  const isDimLocked = chart !== "line" && dimLocked(by);
  const chip = (active: boolean) =>
    `rounded-md border px-3 py-1.5 text-xs font-medium ${
      active
        ? "border-green-500 bg-green-500/15 text-green-300"
        : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
    }`;

  // Breakdown by=province: BE label có thể là mã tỉnh (chưa có
  // data_labels cho mã v2) — hiện tên tỉnh từ meta để hàng bấm được
  // nhận diện đúng tỉnh; key vẫn là mã để chọn/lọc.
  const rowLabel = (r: { key: string; label: string }) =>
    by === "province"
      ? (meta?.dimensions.provinces.find((p) => p.code === r.key)?.label ??
        r.label)
      : r.label;

  const lineData = (trend?.points ?? []).map((p) => ({
    label: p.period.slice(5),
    value: p.value,
    prevValue: p.prev_value,
  }));

  return (
    <div className="p-4">
      <h1 className="text-lg font-bold text-neutral-100">{t("data.explorerTitle")}</h1>
      <p className="mt-1 text-xs text-neutral-400">{t("data.explorerSubtitle")}</p>

      <div className="mt-4 space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {t("data.metric")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(meta?.metrics ?? []).map((m) => {
              const locked = metricLocked(m.min_tier);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    locked
                      ? undefined
                      : setParam({ metric: m.key })
                  }
                  className={`${chip(metric === m.key && !locked)} ${locked ? "cursor-not-allowed border-dashed opacity-50" : ""}`}
                  aria-label={locked ? `${m.label} (${t("data.locked")})` : m.label}
                >
                  {locked ? <Lock className="mr-1 inline h-3 w-3" /> : null} {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {t("data.chartType")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["line", "bar", "donut", "table"] as ChartType[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setParam({ chart: c })}
                className={chip(chart === c)}
              >
                {t(`data.chart${c === "line" ? "Line" : c === "bar" ? "Bar" : c === "donut" ? "Donut" : "Table"}` as "data.chartLine")}
              </button>
            ))}
          </div>
        </div>

        {chart !== "line" ? (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              {t("data.dimension")}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DIMENSIONS.map((d) => {
                const locked = dimLocked(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => (locked ? undefined : setParam({ by: d }))}
                    className={`${chip(by === d && !locked)} ${locked ? "cursor-not-allowed border-dashed opacity-50" : ""}`}
                    aria-label={locked ? `${t(DIM_LABEL_KEYS[d])} (${t("data.locked")})` : t(DIM_LABEL_KEYS[d])}
                  >
                    {locked ? <Lock className="mr-1 inline h-3 w-3" /> : null} {t(DIM_LABEL_KEYS[d])}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-900 bg-red-950/50 p-4 text-sm text-red-300">
          {error}
        </div>
      ) : null}
      {loading ? <p className="mt-4 text-sm text-neutral-400">{t("data.loading")}</p> : null}

      <div className="mt-4">
        {isMetricLocked && metricMeta ? (
          <LockedCard
            dark
            title={metricMeta.label}
            message={t("data.lockedViews")}
            source={`data-explorer-metric-${metric}`}
          />
        ) : isDimLocked ? (
          <LockedCard
            dark
            title={t(DIM_LABEL_KEYS[by])}
            message={
              by === "venue_type" ? t("data.lockedVenueType") : t("data.lockedIndustry")
            }
            source={`data-explorer-dim-${by}`}
          />
        ) : chart === "line" && trend ? (
          <section className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
            <h2 className="text-sm font-semibold text-neutral-100">{trend.label}</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {trend.from} → {trend.to}
            </p>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={lineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                  formatter={(v: unknown, name: string | number | undefined) => [
                    formatNumber(typeof v === "number" ? v : 0, locale),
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
            <DataTable
              dark
              caption={t("data.tableCaption", { title: trend.label })}
              columns={[t("data.filterTime"), trend.label, t("data.prevPeriod")]}
              rows={trend.points.map((p) => [
                p.period,
                formatNumber(p.value, locale),
                p.prev_value !== null ? formatNumber(p.prev_value, locale) : "—",
              ])}
            />
            {trend.note ? <p className="mt-2 text-xs text-neutral-500">{trend.note}</p> : null}
          </section>
        ) : breakdown ? (
          <section className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
            <h2 className="text-sm font-semibold text-neutral-100">{breakdown.label}</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {t(DIM_LABEL_KEYS[by])} · {breakdown.from} → {breakdown.to}
            </p>
            {chart === "table" ? (
              <DataTable
                dark
                caption={t("data.tableCaption", { title: breakdown.label })}
                columns={[t(DIM_LABEL_KEYS[by]), breakdown.label, t("data.share")]}
                rows={breakdown.rows.map((r) => [
                  rowLabel(r),
                  formatNumber(r.value, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
                onRowClick={
                  by === "province" && onSelectProvinceByCode
                    ? (i) => onSelectProvinceByCode(breakdown.rows[i].key)
                    : undefined
                }
              />
            ) : chart === "donut" ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(v: unknown, name: string | number | undefined) => [
                      formatNumber(typeof v === "number" ? v : 0, locale),
                      name,
                    ]}
                  />
                  <Pie
                    data={breakdown.rows.map((r) => ({ label: rowLabel(r), value: r.value }))}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={70}
                    outerRadius={110}
                    paddingAngle={2}
                  >
                    {breakdown.rows.map((r, i) => (
                      <Cell key={r.label} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  layout="vertical"
                  data={breakdown.rows.map((r) => ({ label: rowLabel(r), value: r.value }))}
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
                    width={110}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(v: unknown) => [
                      formatNumber(typeof v === "number" ? v : 0, locale),
                      breakdown.label,
                    ]}
                  />
                  <Bar dataKey="value" fill="#4ade80" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
            <DataTable
              dark
              caption={t("data.tableCaption", { title: breakdown.label })}
              columns={[t(DIM_LABEL_KEYS[by]), breakdown.label, t("data.share")]}
              rows={breakdown.rows.map((r) => [
                rowLabel(r),
                formatNumber(r.value, locale),
                `${formatNumber(r.share_pct, locale, 1)}%`,
              ])}
              onRowClick={
                by === "province" && onSelectProvinceByCode
                  ? (i) => onSelectProvinceByCode(breakdown.rows[i].key)
                  : undefined
              }
            />
            {breakdown.other ? (
              <p className="mt-3 text-xs text-neutral-500">
                {breakdown.other.label}: {formatNumber(breakdown.other.value, locale)}
              </p>
            ) : null}
            {breakdown.note ? (
              <p className="mt-2 text-xs text-neutral-500">{breakdown.note}</p>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
