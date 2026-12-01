// Trang Data — Tổng quan (R2-2, FE 55–57).
//
// Số liệu từ Data API v1 qua /api/data (xem src/lib/data-api.ts):
// - KPI: GET /v1/snapshot (M1 connections, M2 venues, M3 partners,
//   M4 provinces_covered + growth; views + connections_per_venue chỉ
//   hiện khi tầng lead/account — snapshot trả views cho mọi tầng nên FE
//   tự ẩn với guest theo ma trận).
// - Xu hướng: GET /v1/timeseries metric=connections (guest 30d, lead
//   90d, account 365d; granularity day ≤30d, week ≤90d, month còn lại).
// - Xếp hạng tỉnh: GET /v1/breakdown by=province (guest được).
// - Phân bổ loại địa điểm: by=venue_type (lead trở lên) — guest thấy ổ
//   khóa, KHÔNG fetch.
// Mọi số kèm asOf ("Cập nhật lúc…", không dùng chữ "Realtime"). Bộ lọc
// đồng bộ URL (FE 56); chia sẻ + nhúng + tải CSV/PNG của dữ liệu ĐANG
// HIỂN THỊ (FE 57 — đã lọc theo tầng ở server, không dùng /v1/exports).

"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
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
  SnapshotResponse,
  TimeseriesResponse,
} from "@/lib/data-api";
import {
  fetchBreakdown,
  fetchMeta,
  fetchSnapshot,
  fetchTimeseries,
  getDataTier,
} from "@/lib/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900 sm:text-3xl">
        {value}
      </p>
      {sub ? <p className="mt-1 text-xs text-gray-500">{sub}</p> : null}
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DataPageContent() {
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();
  const [tier, setTier] = useState<DataTier | null>(null);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  const [provinces, setProvinces] = useState<BreakdownResponse | null>(null);
  const [venueTypes, setVenueTypes] = useState<BreakdownResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<"link" | "embed" | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const filters = tier ? parseFilterValues(searchParams, tier) : null;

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
    if (!tier) return;
    const f = parseFilterValues(searchParams, tier);
    const { from, to } = filterQuery(f);
    let cancelled = false;
    // Không setLoading(true) ở đây (lint react-hooks/set-state-in-effect):
    // lần tải đầu loading đã true; khi đổi bộ lọc thì giữ số cũ tới khi
    // số mới về (stale-while-revalidate), lỗi cũ xóa sau khi fetch thành công.
    (async () => {
      try {
        const [snap, ts, prov] = await Promise.all([
          fetchSnapshot(f.days),
          fetchTimeseries({
            metric: "connections",
            from,
            to,
            region: f.region || undefined,
            province: f.province || undefined,
            venue_type: f.venue_type || undefined,
            granularity: f.days <= 30 ? "day" : f.days <= 90 ? "week" : "month",
          }),
          fetchBreakdown({
            metric: "connections",
            by: "province",
            from,
            to,
            region: f.region || undefined,
            venue_type: f.venue_type || undefined,
          }),
        ]);
        if (cancelled) return;
        setSnapshot(snap);
        setTrend(ts);
        setProvinces(prov);
        setError(null);
        if (tier !== "guest") {
          const vt = await fetchBreakdown({
            metric: "connections",
            by: "venue_type",
            from,
            to,
            region: f.region || undefined,
            province: f.province || undefined,
          }).catch(() => null);
          if (!cancelled) setVenueTypes(vt);
        } else {
          setVenueTypes(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t("data.loadFailed"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, searchParams, locale]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("link");
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const embedUrl = `${typeof window === "undefined" ? "" : window.location.origin}/${locale}/data/embed${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const copyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(
        `<iframe src="${embedUrl}" width="100%" height="420" frameborder="0" title="AWING Data"></iframe>`,
      );
      setCopied("embed");
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const downloadCsv = () => {
    if (!trend || !provinces) return;
    const lines = [
      `metric,period,value,prev_value,diff_pct`,
      ...trend.points.map(
        (p) =>
          `connections,${p.period},${p.value},${p.prev_value ?? ""},${p.diff_pct ?? ""}`,
      ),
      ``,
      `province,connections,venues,share_pct`,
      ...provinces.rows.map(
        (r) => `${r.label},${r.connections},${r.venues},${r.share_pct}`,
      ),
    ];
    downloadBlob(
      new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }),
      "awing-data.csv",
    );
  };

  const downloadPng = () => {
    const svg = chartRef.current?.querySelector("svg");
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(
      new Blob([xml], { type: "image/svg+xml;charset=utf-8" }),
    );
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 520;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => {
        if (b) downloadBlob(b, "awing-data-trend.png");
      }, "image/png");
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const metaLabel = (key: string): string | undefined =>
    meta?.metrics.find((m) => m.key === key)?.label;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{t("data.title")}</h1>
      <p className="mt-2 text-gray-600">{t("data.subtitle")}</p>
      {snapshot ? (
        <p className="mt-1 text-sm text-gray-500">
          {t("data.updatedAt", {
            date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, locale),
          })}
          {snapshot.clamped ? ` · ${t("data.clampedNote")}` : ""}
        </p>
      ) : null}

      <div className="mt-6">
        {tier && filters ? (
          <DataFilters meta={meta} tier={tier} values={filters} />
        ) : null}
      </div>

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}{" "}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="font-semibold underline underline-offset-2"
          >
            {t("data.retry")}
          </button>
        </div>
      ) : null}

      {loading && !snapshot ? (
        <p className="mt-8 text-gray-600">{t("data.loading")}</p>
      ) : null}

      {snapshot ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <KpiCard
            label={snapshot.labels.connections ?? t("data.metric")}
            value={formatNumber(snapshot.connections, locale)}
            sub={`${t("data.perDay", { value: formatNumber(snapshot.per_day, locale) })} · ${t("data.perMinute", { value: formatNumber(snapshot.per_minute, locale, 2) })}`}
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
            sub={
              snapshot.growth_pct !== null
                ? `${t("data.growth")}: ${snapshot.growth_pct > 0 ? "+" : ""}${formatNumber(snapshot.growth_pct, locale, 1)}%`
                : undefined
            }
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
                  snapshot.venues > 0 ? snapshot.connections / snapshot.venues : 0,
                  locale,
                  1,
                )}
              />
            </>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {trend ? (
          <div ref={chartRef}>
            <ChartCard
              title={t("data.trendTitle")}
              subtitle={trend.label}
              table={
                <DataTable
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
              <LineChart
                points={trend.points.map((p) => ({
                  label: p.period.slice(5),
                  value: p.value,
                  prevValue: p.prev_value,
                }))}
                locale={locale}
                currentLabel={trend.label}
                prevLabel={t("data.prevPeriod")}
                title={t("data.trendTitle")}
              />
              {trend.note ? <p className="mt-2 text-xs text-gray-500">{trend.note}</p> : null}
              {trend.clamped ? (
                <p className="mt-1 text-xs text-amber-700">{t("data.clampedNote")}</p>
              ) : null}
            </ChartCard>
          </div>
        ) : null}

        {provinces ? (
          <ChartCard
            title={t("data.topProvincesTitle")}
            subtitle={t("data.topProvincesSubtitle")}
            table={
              <DataTable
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
            <BarChart
              rows={provinces.rows.map((r) => ({
                label: r.label,
                value: r.value,
                sharePct: r.share_pct,
              }))}
              locale={locale}
              maxRows={9}
            />
            {provinces.other ? (
              <p className="mt-3 text-xs text-gray-500">
                {provinces.other.label}: {formatNumber(provinces.other.value, locale)} ·{" "}
                {t("data.groupedProvinces", {
                  count: formatNumber(provinces.other.grouped, locale),
                })}
              </p>
            ) : null}
            {provinces.note ? <p className="mt-2 text-xs text-gray-500">{provinces.note}</p> : null}
          </ChartCard>
        ) : null}
      </div>

      <div className="mt-4">
        {tier === "guest" ? (
          <LockedCard
            title={t("data.venueTypeTitle")}
            message={t("data.lockedVenueType")}
            source="data-overview-venue-type"
          />
        ) : venueTypes ? (
          <ChartCard
            title={t("data.venueTypeTitle")}
            subtitle={venueTypes.label}
            table={
              <DataTable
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
            <DonutChart
              rows={venueTypes.rows.map((r) => ({
                label: r.label,
                value: r.value,
                sharePct: r.share_pct,
              }))}
              locale={locale}
              total={venueTypes.total}
            />
            {venueTypes.note ? (
              <p className="mt-2 text-xs text-gray-500">{venueTypes.note}</p>
            ) : null}
          </ChartCard>
        ) : null}
      </div>

      <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-gray-900">{t("data.shareTitle")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            {copied === "link" ? t("data.linkCopied") : t("data.copyLink")}
          </button>
          <button
            type="button"
            onClick={copyEmbed}
            className="rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            {copied === "embed" ? t("data.embedCopied") : t("data.embedCode")}
          </button>
          <a
            href={embedUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            {t("data.openEmbed")}
          </a>
          <button
            type="button"
            onClick={downloadCsv}
            disabled={!trend || !provinces}
            className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
          >
            {t("data.downloadCsv")}
          </button>
          <button
            type="button"
            onClick={downloadPng}
            disabled={!trend}
            className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
          >
            {t("data.downloadPng")}
          </button>
        </div>
        <p className="mt-3 text-xs text-gray-500">{t("data.exportNote")}</p>
      </section>
    </main>
  );
}

export default function DataPage() {
  return (
    <Suspense>
      <DataPageContent />
    </Suspense>
  );
}
