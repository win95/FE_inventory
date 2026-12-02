// Panel dưới trang /data Radar: KPI M1–M4 (+ views/connections_per_venue
// cho lead+), timeline Recharts (area + kỳ trước), breakdown tỉnh (bar
// ngang Recharts) + donut loại địa điểm (Recharts Pie), bảng dữ liệu thay
// thế cho mỗi chart (DataTable dark, giữ quy tắc FE 61). View heatmap:
// thêm bảng mật độ gộp từ ô H3.

"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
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
  HexesResponse,
  SnapshotResponse,
  TimeseriesResponse,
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

function RadarPanel({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  table: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useLocale();
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="rounded-xl border border-[#222222] bg-[#141414]/70 p-4">
      <h2 className="text-sm font-semibold text-neutral-100">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p> : null}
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

export default function RadarPanels({
  tier,
  snapshot,
  trend,
  provinces,
  venueTypes,
  venueTypeError,
  hexes,
  view,
  chartRef,
  onSelectProvinceByCode,
}: {
  tier: DataTier;
  snapshot: SnapshotResponse | null;
  trend: TimeseriesResponse | null;
  provinces: BreakdownResponse | null;
  venueTypes: BreakdownResponse | null;
  venueTypeError: string | null;
  hexes: HexesResponse | null;
  view: "overview" | "heatmap";
  chartRef: React.RefObject<HTMLDivElement | null>;
  /** Bấm 1 hàng Top tỉnh → bay tới tỉnh đó + mở panel chi tiết. */
  onSelectProvinceByCode?: (code: string) => void;
}) {
  const { locale, t } = useLocale();

  const hexRows = useMemo(() => {
    if (!hexes) return [];
    const byProvince = new Map<string, { connections: number; venues: number }>();
    for (const c of hexes.cells) {
      const key = "label" in c ? c.label : c.province;
      const cur = byProvince.get(key) ?? { connections: 0, venues: 0 };
      cur.connections += c.connections;
      cur.venues += c.venues;
      byProvince.set(key, cur);
    }
    return [...byProvince.entries()]
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.connections - a.connections);
  }, [hexes]);

  const timelineData = (trend?.points ?? []).map((p) => ({
    label: p.period.slice(5),
    value: p.value,
    prevValue: p.prev_value,
  }));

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

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {trend ? (
          <div ref={chartRef}>
            <RadarPanel
              title={t("data.trendTitle")}
              subtitle={trend.label}
              table={
                <DataTable
                  dark
                  caption={t("data.tableCaption", { title: t("data.trendTitle") })}
                  columns={[t("data.filterTime"), trend.label, t("data.prevPeriod")]}
                  rows={trend.points.map((p) => [
                    p.period,
                    formatNumber(p.value, locale),
                    p.prev_value !== null ? formatNumber(p.prev_value, locale) : "—",
                  ])}
                />
              }
            >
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
              {trend.note ? <p className="mt-2 text-xs text-neutral-500">{trend.note}</p> : null}
              {trend.clamped ? (
                <p className="mt-1 text-xs text-amber-400">{t("data.clampedNote")}</p>
              ) : null}
            </RadarPanel>
          </div>
        ) : null}

        {provinces ? (
          <RadarPanel
            title={t("data.topProvincesTitle")}
            subtitle={t("data.topProvincesSubtitle")}
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.topProvincesTitle") })}
                columns={[
                  t("data.rank"),
                  t("data.province"),
                  provinces.label,
                  t("data.share"),
                ]}
                rows={provinces.rows.map((r, i) => [
                  String(i + 1),
                  r.label,
                  formatNumber(r.value, locale),
                  `${formatNumber(r.share_pct, locale, 1)}%`,
                ])}
              />
            }
          >
            <TopRows
              rows={provinces.rows.slice(0, 9).map((r) => ({
                label: r.label,
                value: r.value,
                sharePct: r.share_pct,
                color: "#4ade80",
                code: r.key,
              }))}
              onSelect={(row) =>
                onSelectProvinceByCode?.(row.code ?? row.label)
              }
            />
            {provinces.other ? (
              <p className="mt-2 text-xs text-neutral-500">
                {provinces.other.label}: {formatNumber(provinces.other.value, locale)} ·{" "}
                {t("data.groupedProvinces", {
                  count: formatNumber(provinces.other.grouped, locale),
                })}
              </p>
            ) : null}
            {provinces.note ? <p className="mt-2 text-xs text-neutral-500">{provinces.note}</p> : null}
          </RadarPanel>
        ) : null}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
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
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.venueTypeTitle") })}
                columns={[t("data.filterVenueType"), venueTypes.label, t("data.share")]}
                rows={venueTypes.rows.map((r) => [
                  r.label,
                  formatNumber(r.value, locale),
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

        {view === "heatmap" && hexes && hexRows.length > 0 ? (
          <RadarPanel
            title={t("data.radar.hexTableTitle")}
            subtitle={t("data.heatmapTitle")}
            table={
              <DataTable
                dark
                caption={t("data.tableCaption", { title: t("data.radar.hexTableTitle") })}
                columns={[
                  t("data.province"),
                  t("data.metric"),
                  t("data.filterVenueType"),
                ]}
                rows={hexRows.map((r) => [
                  r.label,
                  formatNumber(r.connections, locale),
                  formatNumber(r.venues, locale),
                ])}
              />
            }
          >
            <p className="text-xs text-neutral-400">{t("data.heatmapHint")}</p>
            <p className="mt-1 text-xs text-neutral-400">
              {formatNumber(hexRows.length, locale)} {t("data.province")} ·{" "}
              {formatNumber(
                hexRows.reduce((s, r) => s + r.connections, 0),
                locale,
              )}{" "}
              {t("data.metric")}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {t("data.updatedAt", { date: hexes.asOf.date ?? hexes.date })}
              {hexes.other
                ? ` · ${t("data.groupedProvinces", { count: formatNumber(hexes.other.grouped, locale) })}`
                : ""}
            </p>
          </RadarPanel>
        ) : null}
      </div>
    </div>
  );
}
