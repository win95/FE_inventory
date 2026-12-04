// Trang tỉnh (T-NetworkRegion): /network/regions/{province} — bản đơn giản
// (quyết định 4A 2026-12-02): KPI tỉnh + trend 30 ngày + top loại địa điểm
// + map nhỏ, tái dùng RadarMap/TopRows của trang /network. Dữ liệu load
// client-side qua BFF /api/data (no-store) như trang /network — shell
// prerender không chứa số liệu theo tier. Tỉnh được giải quyết qua /v1/meta
// (đủ 34 tỉnh) nên tỉnh chưa có số liệu vẫn mở được (hiện 0), không 404.
// Venue_type là lead+ (guest thấy LockedCard, không fetch).

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import RadarMap, { type BubbleDatum } from "./RadarMap";
import TopRows from "./TopRows";
import LockedCard, { LockIcon } from "./LockedCard";
import { CHART_PALETTE, DataTable } from "./charts";
import { filterQuery } from "./DataFilters";
import {
  matchProvinceSlug,
  provinceCentroid,
  provinceSlug,
} from "@/lib/data/province-centroids";
import {
  fetchMeta,
  fetchSnapshot,
  fetchTimeseries,
  fetchTopProvinces,
  fetchBreakdown,
  getDataTier,
  isForbidden,
  type BreakdownResponse,
  type DataTier,
  type MetaDimensionItem,
  type SnapshotResponse,
  type TimeseriesResponse,
  type TopProvincesResponse,
} from "@/lib/data-api";
import { AUTH_CHANGE_EVENT } from "@/lib/auth";
import { formatCompact, formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";
import { Skeleton } from "@/components/shadcn-ui/skeleton";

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

function Panel({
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
      {subtitle ? (
        <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p>
      ) : null}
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

export default function RegionDetail({ slug }: { slug: string }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [tier, setTier] = useState<DataTier>("guest");
  const [tierResolved, setTierResolved] = useState(false);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [metaProvince, setMetaProvince] = useState<MetaDimensionItem | null>(
    null,
  );
  const [provinces, setProvinces] = useState<TopProvincesResponse | null>(
    null,
  );
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  const [venueTypes, setVenueTypes] = useState<BreakdownResponse | null>(null);
  const [venueTypeError, setVenueTypeError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  // Đổi tỉnh (bấm bong bóng trên map nhỏ) → xóa dữ liệu cũ ngay lúc render
  // (render-guard như DataDashboard; không làm trong effect: lint
  // react-hooks/set-state-in-effect cấm setState đồng bộ trong effect).
  const [prevSlug, setPrevSlug] = useState(slug);
  if (prevSlug !== slug) {
    setPrevSlug(slug);
    setSnapshot(null);
    setMetaProvince(null);
    setProvinces(null);
    setTrend(null);
    setVenueTypes(null);
    setVenueTypeError(null);
    setError(null);
    setNotFound(false);
    setLoading(true);
  }

  // Tier lúc mount + cập nhật khi đăng nhập/đăng xuất giữa phiên
  // (cùng cơ chế AUTH_CHANGE_EVENT như DataDashboard, §8.1 mục 4).
  useEffect(() => {
    let cancelled = false;
    const detectTier = async () => {
      const { tier: detected } = await getDataTier();
      if (!cancelled) {
        setTier(detected);
        setTierResolved(true);
      }
    };
    detectTier();
    window.addEventListener(AUTH_CHANGE_EVENT, detectTier);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGE_EVENT, detectTier);
    };
  }, []);

  const { from, to } = useMemo(
    () => filterQuery({ days: 30, region: "", venue_type: "", province: "" }),
    [],
  );

  useEffect(() => {
    if (!tierResolved) return;
    let cancelled = false;
    (async () => {
      try {
        const [snap, meta] = await Promise.all([
          fetchSnapshot(30),
          fetchMeta(locale),
        ]);
        if (cancelled) return;
        const found = meta.dimensions.provinces.find((p) =>
          matchProvinceSlug(slug, p.code),
        );
        if (!found) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        setSnapshot(snap);
        setMetaProvince(found);
        // B4 dùng chung với /network (mục 7): rank + views cửa sổ.
        // views = lead (khóa 2026-12-04): guest KHÔNG fetch.
        if (tier !== "guest") {
          const prov = await fetchTopProvinces({ from, to, limit: 34 });
          if (cancelled) return;
          setProvinces(prov);
        }
        // Trend views chỉ lead+ (guest: KHÔNG fetch, panel hiện khóa).
        if (tier !== "guest") {
          const ts = await fetchTimeseries({
            metric: "views",
            from,
            to,
            province: found.code,
            granularity: "day",
          });
          if (cancelled) return;
          setTrend(ts);
        }
        if (tier !== "guest") {
          try {
            const vt = await fetchBreakdown({
              metric: "views",
              by: "venue_type",
              from,
              to,
              province: found.code,
            });
            if (!cancelled) {
              setVenueTypes(vt);
              setVenueTypeError(null);
            }
          } catch (vtErr) {
            if (!cancelled) {
              setVenueTypes(null);
              setVenueTypeError(
                isForbidden(vtErr)
                  ? t("data.lockedVenueType")
                  : vtErr instanceof Error
                    ? vtErr.message
                    : t("data.venueTypeLoadFailed"),
              );
            }
          }
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : t("data.loadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // t đổi identity mỗi render — không đưa vào deps (tránh refetch vô hạn).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierResolved, tier, locale, slug]);

  // Hàng số liệu của tỉnh này trong B4 (vắng = 0, tỉnh chưa có dữ liệu).
  const row = useMemo(
    () =>
      provinces?.provinces.find(
        (p) => metaProvince && p.province_code === metaProvince.code,
      ) ?? null,
    [provinces, metaProvince],
  );
  const views = row?.views ?? 0;
  const places = row?.places ?? 0;
  const totalViews = useMemo(
    () => (provinces?.provinces ?? []).reduce((s, p) => s + p.views, 0),
    [provinces],
  );
  const sharePct =
    totalViews > 0 ? (views * 100) / totalViews : null;

  const bubbles: BubbleDatum[] = useMemo(() => {
    if (!provinces) return [];
    return provinces.provinces
      .map((p) => {
        const c = provinceCentroid(p.province_code);
        if (!c) return null;
        return {
          code: p.province_code,
          label: p.province_name,
          views: p.views,
          places: p.places,
          sharePct: totalViews > 0 ? (p.views * 100) / totalViews : null,
          lng: c.lng,
          lat: c.lat,
        } as BubbleDatum;
      })
      .filter((b): b is BubbleDatum => b !== null);
  }, [provinces, totalViews]);

  // Bấm bong bóng tỉnh khác trên map nhỏ → sang trang tỉnh đó.
  const onSelectProvince = useCallback(
    (b: BubbleDatum) => {
      router.push(`/${locale}/network/regions/${provinceSlug(b.code)}`);
    },
    [locale, router],
  );

  const timelineData = useMemo(
    () =>
      (trend?.points ?? []).map((p) => ({
        label: p.period,
        value: p.value,
        prevValue: p.prev_value,
      })),
    [trend],
  );

  if (loading && !snapshot) {
    return (
      <div className="radar-dots min-h-screen bg-[#0f0f0f] px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-3">
          <Skeleton className="h-6 w-40 bg-neutral-800/70" />
          <Skeleton className="h-8 w-64 bg-neutral-800/70" />
          <div className="grid gap-2 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[68px] w-full bg-neutral-800/70" />
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Skeleton className="h-[360px] w-full bg-neutral-800/70" />
            <Skeleton className="h-[360px] w-full bg-neutral-800/70" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || (!loading && !metaProvince)) {
    return (
      <div className="radar-dots min-h-screen bg-[#0f0f0f] px-3 py-4">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm text-neutral-400">
            {t("data.radar.regionNotFound")}
          </p>
          <Link
            href={`/${locale}/network`}
            className="mt-2 inline-block text-sm font-medium text-green-400 hover:underline"
          >
            ← {t("nav.data")}
          </Link>
        </div>
      </div>
    );
  }

  if (error || !snapshot || !metaProvince) {
    return (
      <div className="radar-dots min-h-screen bg-[#0f0f0f] px-3 py-4">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm text-red-300">
            {error ?? t("data.loadFailed")}
          </p>
          <Link
            href={`/${locale}/network`}
            className="mt-2 inline-block text-sm font-medium text-green-400 hover:underline"
          >
            ← {t("nav.data")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="radar-dots min-h-screen bg-[#0f0f0f] px-3 py-4 text-neutral-100">
      <div className="mx-auto max-w-6xl">
        <Link
          href={`/${locale}/network`}
          className="text-sm font-medium text-green-400 hover:underline"
        >
          ← {t("nav.data")}
        </Link>
        <h1 className="mt-3 text-2xl font-bold">{metaProvince.label}</h1>
        <p className="mt-1 font-mono text-xs text-neutral-500">
          {t("data.updatedAt", {
            date: formatDate(
              snapshot.asOf.updated_at ?? snapshot.asOf.date,
              locale,
            ),
          })}
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-[#222222] bg-[#141414]/80 p-3">
            <p className="text-xs text-neutral-400">
              {snapshot.labels.views ?? t("data.metric")}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold tabular-nums">
              {tier === "guest" ? (
                <>
                  <LockIcon className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span>—</span>
                </>
              ) : (
                formatNumber(views, locale)
              )}
            </p>
            {tier === "guest" ? (
              <p className="mt-0.5 text-[11px] text-neutral-500">
                {t("data.locked")}
              </p>
            ) : null}
          </div>
          <div className="rounded-xl border border-[#222222] bg-[#141414]/80 p-3">
            <p className="text-xs text-neutral-400">
              {snapshot.labels.places ?? t("data.metric")}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold tabular-nums">
              {tier === "guest" ? (
                <>
                  <LockIcon className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span>—</span>
                </>
              ) : (
                formatNumber(places, locale)
              )}
            </p>
            {tier === "guest" ? (
              <p className="mt-0.5 text-[11px] text-neutral-500">
                {t("data.locked")}
              </p>
            ) : null}
          </div>
          <div className="rounded-xl border border-[#222222] bg-[#141414]/80 p-3">
            <p className="text-xs text-neutral-400">{t("data.share")}</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold tabular-nums">
              {tier === "guest" ? (
                <>
                  <LockIcon className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span>—</span>
                </>
              ) : sharePct !== null ? (
                `${formatNumber(sharePct, locale, 1)}%`
              ) : (
                "—"
              )}
            </p>
            {tier === "guest" ? (
              <p className="mt-0.5 text-[11px] text-neutral-500">
                {t("data.locked")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="relative h-[360px] overflow-hidden rounded-xl border border-[#222222]">
            <RadarMap
              bubbles={bubbles}
              hexes={[]}
              hexMode="province"
              showNodes
              showFill
              showHexes={false}
              showHeatmap={false}
              flyToProvince={bubbles.length > 0 ? metaProvince.code : null}
              onSelectProvince={onSelectProvince}
              onSelectHex={() => {}}
              labels={{
                views: snapshot.labels.views ?? t("data.metric"),
                places: snapshot.labels.places ?? t("data.metric"),
              }}
            />
          </div>

          {tier === "guest" ? (
            <LockedCard
              title={t("data.trendTitle")}
              message={t("data.lockedViews")}
              source="network-region-trend"
              dark
            />
          ) : trend ? (
            <Panel
              title={t("data.trendTitle")}
              subtitle={trend.label}
              table={
                <DataTable
                  dark
                  caption={t("data.tableCaption", {
                    title: t("data.trendTitle"),
                  })}
                  columns={[
                    t("data.filterTime"),
                    trend.label,
                    t("data.prevPeriod"),
                  ]}
                  rows={trend.points.map((p) => [
                    p.period,
                    formatNumber(p.value, locale),
                    p.prev_value !== null
                      ? formatNumber(p.prev_value, locale)
                      : "—",
                  ])}
                />
              }
            >
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart
                  data={timelineData}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid stroke="#262626" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    interval={Math.max(
                      0,
                      Math.floor(timelineData.length / 8),
                    )}
                  />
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
              {trend.note ? (
                <p className="mt-2 text-xs text-neutral-500">{trend.note}</p>
              ) : null}
              {trend.clamped ? (
                <p className="mt-1 text-xs text-amber-400">
                  {t("data.clampedNote")}
                </p>
              ) : null}
            </Panel>
          ) : null}
        </div>

        <div className="mt-3">
          {tier === "guest" ? (
            <LockedCard
              title={t("data.venueTypeTitle")}
              message={t("data.lockedVenueType")}
              source="network-region-venue-type"
              dark
            />
          ) : venueTypeError ? (
            <p className="text-sm text-red-300">{venueTypeError}</p>
          ) : venueTypes ? (
            <Panel
              title={t("data.venueTypeTitle")}
              table={
                <DataTable
                  dark
                  caption={t("data.tableCaption", {
                    title: t("data.venueTypeTitle"),
                  })}
                  columns={[
                    t("data.rank"),
                    t("data.filterVenueType"),
                    snapshot.labels.views ?? t("data.metric"),
                    snapshot.labels.places ?? t("data.filterVenueType"),
                    t("data.share"),
                  ]}
                  rows={venueTypes.rows.map((r, i) => [
                    String(i + 1),
                    r.label,
                    formatNumber(r.value, locale),
                    formatNumber(r.places, locale),
                    r.share_pct !== null
                      ? `${formatNumber(r.share_pct, locale, 1)}%`
                      : "—",
                  ])}
                />
              }
            >
              <TopRows
                rows={venueTypes.rows.map((r, i) => ({
                  label: r.label,
                  value: r.value,
                  sharePct: r.share_pct,
                  color: CHART_PALETTE[i % CHART_PALETTE.length],
                }))}
              />
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
