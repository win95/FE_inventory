// Trang Data — Explorer (R2-2, FE 58).
//
// Tự chọn chỉ số (từ /v1/meta: key + label + min_tier), chiều breakdown
// (venue_type/province/region/industry/format) và kiểu biểu đồ
// (line = timeseries theo thời gian; bar/donut/table = breakdown).
// Mục bị khóa hiện ổ khóa + bấm mở LeadForm (useOpenLead) — FE chỉ
// ẩn/hiện, server enforce; nội dung bị khóa KHÔNG fetch.
// - Chỉ số views/connections_per_venue: lead trở lên.
// - Chiều venue_type: lead trở lên; industry/format: lead có ngành đã
//   điền hoặc account (FE không biết lead đã điền ngành chưa nên coi
//   lead là khóa; account fetch được nhưng BE trả rỗng + note vì ETL
//   mô phỏng R2 chưa cấp chiều này — hiện đúng note, không bịa số).
// Trạng thái (metric/by/chart) + bộ lọc đồng bộ URL để chia sẻ view.

"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import DataFilters, {
  filterQuery,
  parseFilterValues,
} from "@/components/data/DataFilters";
import LockedCard from "@/components/data/LockedCard";
import {
  BarChart,
  ChartCard,
  DataTable,
  DonutChart,
  LineChart,
} from "@/components/data/charts";
import type {
  BreakdownResponse,
  DataTier,
  MetaResponse,
  TimeseriesResponse,
} from "@/lib/data-api";
import {
  fetchBreakdown,
  fetchMeta,
  fetchTimeseries,
  getDataTier,
} from "@/lib/data-api";
import { formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";
import { useOpenLead } from "@/components/LeadContext";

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

function dimLabelKey(dim: Dimension): (typeof DIM_LABEL_KEYS)[Dimension] {
  return DIM_LABEL_KEYS[dim];
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="inline h-3.5 w-3.5"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function ExplorerPageContent() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openLead = useOpenLead();
  const [tier, setTier] = useState<DataTier | null>(null);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  const [breakdown, setBreakdown] = useState<BreakdownResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const metric = searchParams.get("metric") ?? "connections";
  const by = (searchParams.get("by") ?? "province") as Dimension;
  const chart = (searchParams.get("chart") ?? "line") as ChartType;

  const metricLocked = (minTier: string): boolean =>
    tier !== null && TIER_RANK[tier] < (minTier === "lead" ? 1 : 0);
  const dimLocked = (dim: Dimension): boolean => {
    if (!tier) return false;
    if (dim === "venue_type") return tier === "guest";
    if (dim === "industry" || dim === "format") return tier !== "account";
    return false;
  };

  const setParam = (patch: { metric?: string; by?: Dimension; chart?: ChartType }) => {
    const next = new URLSearchParams(searchParams.toString());
    if (patch.metric !== undefined) next.set("metric", patch.metric);
    if (patch.by !== undefined) next.set("by", patch.by);
    if (patch.chart !== undefined) next.set("chart", patch.chart);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { tier: detected } = await getDataTier();
      if (cancelled) return;
      setTier(detected);
      const m = await fetchMeta(locale).catch(() => null);
      if (!cancelled) setMeta(m);
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  useEffect(() => {
    if (!tier || !meta) return;
    const metricMeta = meta.metrics.find((m) => m.key === metric);
    if (!metricMeta || metricLocked(metricMeta.min_tier)) return;
    if (chart !== "line" && dimLocked(by)) return;
    const f = parseFilterValues(searchParams, tier);
    const { from, to } = filterQuery(f);
    let cancelled = false;
    // Không setLoading(true) ở đây (lint react-hooks/set-state-in-effect):
    // lần tải đầu loading đã true; khi đổi lựa chọn thì giữ số cũ tới khi
    // số mới về, lỗi cũ xóa sau khi fetch thành công.
    (async () => {
      try {
        if (chart === "line") {
          const ts = await fetchTimeseries({
            metric,
            from,
            to,
            region: f.region || undefined,
            province: f.province || undefined,
            venue_type: f.venue_type || undefined,
            granularity: f.days <= 30 ? "day" : f.days <= 90 ? "week" : "month",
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
            region: f.region || undefined,
            province: f.province || undefined,
            venue_type: f.venue_type || undefined,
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
  }, [tier, meta, metric, by, chart, searchParams, locale]);

  const filters = tier ? parseFilterValues(searchParams, tier) : null;
  const metricMeta = meta?.metrics.find((m) => m.key === metric);
  const isMetricLocked = metricMeta ? metricLocked(metricMeta.min_tier) : false;
  const isDimLocked = chart !== "line" && dimLocked(by);
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium ${
      active
        ? "border-green-700 bg-green-700 text-white"
        : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
    }`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
        {t("data.explorerTitle")}
      </h1>
      <p className="mt-2 text-gray-600">{t("data.explorerSubtitle")}</p>

      <div className="mt-6">
        {tier && filters ? <DataFilters meta={meta} tier={tier} values={filters} /> : null}
      </div>

      <div className="mt-6 space-y-4">
        <div>
          <p className="text-xs font-medium text-gray-600">{t("data.metric")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(meta?.metrics ?? []).map((m) => {
              const locked = metricLocked(m.min_tier);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    locked
                      ? openLead(`data-explorer-metric-${m.key}`)
                      : setParam({ metric: m.key })
                  }
                  className={`${chip(metric === m.key && !locked)} ${locked ? "border-dashed text-gray-500" : ""}`}
                  aria-label={locked ? `${m.label} (${t("data.locked")})` : m.label}
                >
                  {locked ? <LockIcon /> : null} {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-gray-600">{t("data.chartType")}</p>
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
            <p className="text-xs font-medium text-gray-600">{t("data.dimension")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DIMENSIONS.map((d) => {
                const locked = dimLocked(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      locked
                        ? openLead(`data-explorer-dim-${d}`)
                        : setParam({ by: d })
                    }
                    className={`${chip(by === d && !locked)} ${locked ? "border-dashed text-gray-500" : ""}`}
                    aria-label={locked ? `${t(dimLabelKey(d))} (${t("data.locked")})` : t(dimLabelKey(d))}
                  >
                    {locked ? <LockIcon /> : null} {t(dimLabelKey(d))}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      ) : null}
      {loading ? <p className="mt-6 text-gray-600">{t("data.loading")}</p> : null}

      <div className="mt-6">
        {isMetricLocked && metricMeta ? (
          <LockedCard
            title={metricMeta.label}
            message={t("data.lockedViews")}
            source={`data-explorer-metric-${metric}`}
          />
        ) : isDimLocked ? (
          <LockedCard
            title={t(dimLabelKey(by))}
            message={
              by === "venue_type" ? t("data.lockedVenueType") : t("data.lockedIndustry")
            }
            source={`data-explorer-dim-${by}`}
          />
        ) : chart === "line" && trend ? (
          <ChartCard
            title={trend.label}
            subtitle={`${trend.from} → ${trend.to}`}
            table={
              <DataTable
                caption={t("data.tableCaption", { title: trend.label })}
                columns={[t("data.filterTime"), trend.label, t("data.prevPeriod")]}
                rows={trend.points.map((p) => [
                  p.period,
                  formatNumber(p.value, locale),
                  p.prev_value !== null ? formatNumber(p.prev_value, locale) : "—",
                ])}
              />
            }
          >
            <LineChart
              points={trend.points.map((p) => ({
                label: p.period.slice(5),
                value: p.value,
                prevValue: p.prev_value,
              }))}
              locale={locale}
              currentLabel={trend.label}
              prevLabel={t("data.prevPeriod")}
              title={trend.label}
            />
            {trend.note ? <p className="mt-2 text-xs text-gray-500">{trend.note}</p> : null}
          </ChartCard>
        ) : breakdown ? (
          <ChartCard
            title={breakdown.label}
            subtitle={`${t(dimLabelKey(by))} · ${breakdown.from} → ${breakdown.to}`}
            table={
              <DataTable
                caption={t("data.tableCaption", { title: breakdown.label })}
                columns={[t(dimLabelKey(by)), breakdown.label, t("data.share")]}
                rows={breakdown.rows.map((r) => [
                  r.label,
                  formatNumber(r.value, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
              />
            }
          >
            {chart === "table" ? (
              <DataTable
                caption={t("data.tableCaption", { title: breakdown.label })}
                columns={[t(dimLabelKey(by)), breakdown.label, t("data.share")]}
                rows={breakdown.rows.map((r) => [
                  r.label,
                  formatNumber(r.value, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
              />
            ) : chart === "donut" ? (
              <DonutChart
                rows={breakdown.rows.map((r) => ({
                  label: r.label,
                  value: r.value,
                  sharePct: r.share_pct,
                }))}
                locale={locale}
                total={breakdown.total}
              />
            ) : (
              <BarChart
                rows={breakdown.rows.map((r) => ({
                  label: r.label,
                  value: r.value,
                  sharePct: r.share_pct,
                }))}
                locale={locale}
              />
            )}
            {breakdown.other ? (
              <p className="mt-3 text-xs text-gray-500">
                {breakdown.other.label}: {formatNumber(breakdown.other.value, locale)}
              </p>
            ) : null}
            {breakdown.note ? (
              <p className="mt-2 text-xs text-gray-500">{breakdown.note}</p>
            ) : null}
          </ChartCard>
        ) : null}
      </div>
    </main>
  );
}

export default function DataExplorerPage() {
  return (
    <Suspense>
      <ExplorerPageContent />
    </Suspense>
  );
}
