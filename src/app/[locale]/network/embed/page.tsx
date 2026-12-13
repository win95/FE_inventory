// Trang nhúng (FE 57): bản gọn của /network — KPI + biểu đồ xu hướng,
// không chrome (SiteChrome/Footer tự ẩn trên đường dẫn này). Đọc cùng
// bộ lọc từ URL (?days=&region=&venue_type=&province=) như /network;
// tầng áp dụng theo người xem (guest mặc định; lead/account nếu trình
// duyệt có lead token / cookie phiên — route handler /api/data lo).

"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChartCard, DataTable, filterQuery, LineChart, parseFilterValues } from "@awing/network/ui";
import type {
  DataTier,
  SnapshotResponse,
  TimeseriesResponse,
} from "@awing/network/data-api";
import {
  fetchSnapshot,
  fetchTimeseries,
  getDataTier,
} from "@awing/network/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";
import NetworkHostProvider from "@/components/NetworkHostProvider";
import { translateNetwork } from "@awing/network/i18n";

function EmbedPageContent() {
  const { locale, t } = useLocale();
  const td = (key: Parameters<typeof translateNetwork>[1], vars?: Record<string, string>) => translateNetwork(locale, key, vars);
  const searchParams = useSearchParams();
  const [tier, setTier] = useState<DataTier | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { tier: detected } = await getDataTier();
      if (cancelled) return;
      setTier(detected);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!tier) return;
    const f = parseFilterValues(searchParams, tier);
    const { from, to } = filterQuery(f);
    let cancelled = false;
    (async () => {
      try {
        const fetches: [Promise<SnapshotResponse>, Promise<TimeseriesResponse | null>] = [
          fetchSnapshot(f.days),
          // Trend views mở cho mọi tầng từ 2026-12-07.
          fetchTimeseries({
            metric: "views",
            from,
            to,
            region: f.region || undefined,
            province: f.province || undefined,
            venue_type: f.venue_type || undefined,
            granularity: f.days <= 30 ? "day" : f.days <= 90 ? "week" : "month",
          }),
        ];
        const [snap, ts] = await Promise.all(fetches);
        if (cancelled) return;
        setSnapshot(snap);
        setTrend(ts);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tier, searchParams]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-4">
      <p className="text-sm font-semibold text-green-700">{td("data.embedTitle")}</p>
      {error ? (
        <p className="mt-4 text-sm text-red-700">{td("data.loadFailed")}</p>
      ) : !snapshot ? (
        <p className="mt-4 text-sm text-gray-600">{td("data.loading")}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [
                snapshot.labels.views ?? td("data.metric"),
                snapshot.views !== undefined
                  ? formatNumber(snapshot.views, locale)
                  : "—",
              ],
              [
                snapshot.labels.places ?? td("data.metric"),
                formatNumber(snapshot.places, locale),
              ],
              [
                snapshot.labels.partners ?? td("data.metric"),
                snapshot.partners === null
                  ? "—"
                  : formatNumber(snapshot.partners, locale),
              ],
              [
                td("data.provincesCovered"),
                `${formatNumber(snapshot.provinces_covered, locale)}/${formatNumber(snapshot.provinces_total, locale)}`,
              ],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-gray-200 bg-white p-3">
                <p className="text-xs text-gray-600">{label}</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-gray-900">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            {td("data.updatedAt", {
              date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, locale),
            })}
          </p>
        </>
      )}
      {trend ? (
        <div className="mt-4">
          <ChartCard
            title={td("data.trendTitle")}
            subtitle={trend.label}
            table={
              <DataTable
                caption={td("data.tableCaption", { title: td("data.trendTitle") })}
                columns={[td("data.filterTime"), trend.label, td("data.prevPeriod")]}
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
              prevLabel={td("data.prevPeriod")}
              title={td("data.trendTitle")}
            />
          </ChartCard>
        </div>
      ) : null}
    </main>
  );
}

export default function DataEmbedPage() {
  return (
    <Suspense>
      <NetworkHostProvider>
        <EmbedPageContent />
      </NetworkHostProvider>
    </Suspense>
  );
}
