// Mạng lưới địa điểm (R2-2) — viết lại trên Data API v1 sau khi BE xóa
// /api/network-stats, /api/coverage và SSE /api/events/stats (r2 b5716411).
// - KPI từ GET /v1/snapshot (7 ngày): views (mở cho mọi tầng từ
//   2026-12-07), places, partners (null khi cửa sổ ≠ 30/90/365),
//   provinces_covered/total.
// - Xếp hạng tỉnh: GET /v1/provinces/top (B4, views mở cho mọi tầng
//   từ 2026-12-07) — fetch + hiện cho guest.
// - Phân bổ loại địa điểm: by=venue_type metric=views (lead trở lên)
//   — guest thấy ổ khóa, KHÔNG fetch.
// Bỏ danh sách địa điểm chi tiết (v1 không có endpoint đó) và SSE;
// không còn AdvertiserAuthModal ở trang này.

"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { filterQuery, LockedCard } from "@awing/network/ui";
import {
  BarChart,
  ChartCard,
  DataTable,
  DonutChart,
} from "@awing/network/ui";
import type {
  BreakdownResponse,
  DataTier,
  SnapshotResponse,
  TopProvincesResponse,
} from "@awing/network/data-api";
import {
  fetchBreakdown,
  fetchSnapshot,
  fetchTopProvinces,
  getDataTier,
} from "@awing/network/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";
import NetworkHostProvider from "@/components/NetworkHostProvider";
import { translateNetwork } from "@awing/network/i18n";
import { withLocale } from "@/lib/i18n";

function LocationsPageContent() {
  const { locale, t } = useLocale();
  const td = (key: Parameters<typeof translateNetwork>[1], vars?: Record<string, string>) => translateNetwork(locale, key, vars);
  const [tier, setTier] = useState<DataTier | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [provinces, setProvinces] = useState<TopProvincesResponse | null>(
    null,
  );
  const [venueTypes, setVenueTypes] = useState<BreakdownResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { tier: detected } = await getDataTier();
      if (cancelled) return;
      setTier(detected);
      try {
        const { from, to } = filterQuery({ days: 7, region: "", venue_type: "", province: "", culture_type: "", transport_type: "" });
        const snap = await fetchSnapshot(7);
        if (cancelled) return;
        setSnapshot(snap);
        // B4 dùng chung với /network (mục 7): views mở cho mọi tầng từ 2026-12-07.
        const prov = await fetchTopProvinces({ from, to, limit: 10 });
        if (cancelled) return;
        setProvinces(prov);
        if (detected !== "guest") {
          const vt = await fetchBreakdown({
            metric: "views",
            by: "venue_type",
            from,
            to,
          }).catch(() => null);
          if (!cancelled) setVenueTypes(vt);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t("locations.loadFailed"));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{t("locations.title")}</h1>
      <p className="mt-2">
        <Link href={withLocale("/", locale)} className="text-sm text-green-700 underline underline-offset-2">
          {t("common.backHome")}
        </Link>
      </p>
      <p className="mt-2 text-gray-600">{t("locations.subtitle")}</p>
      {snapshot ? (
        <p className="mt-1 text-sm text-gray-500">
          {td("data.updatedAt", {
            date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, locale),
          })}
        </p>
      ) : null}

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}{" "}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="font-semibold underline underline-offset-2"
          >
            {td("data.retry")}
          </button>
        </div>
      ) : null}
      {!snapshot && !error ? <p className="mt-6 text-gray-600">{t("locations.loading")}</p> : null}

      {snapshot ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
            <div key={String(label)} className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
              <p className="text-sm text-gray-600">{label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900 sm:text-3xl">
                {value}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {provinces ? (
          <ChartCard
            title={t("locations.topProvincesTitle")}
            subtitle={td("data.topProvincesSubtitle")}
            table={
              <DataTable
                caption={td("data.tableCaption", { title: t("locations.topProvincesTitle") })}
                columns={[
                  td("data.rank"),
                  td("data.province"),
                  snapshot?.labels.views ?? td("data.metric"),
                  snapshot?.labels.places ?? td("data.filterVenueType"),
                ]}
                rows={provinces.provinces.map((p) => [
                  String(p.rank),
                  p.province_name,
                  formatNumber(p.views, locale),
                  formatNumber(p.places, locale),
                ])}
              />
            }
          >
            <BarChart
              rows={provinces.provinces.map((p) => ({
                label: p.province_name,
                value: p.views,
                sharePct: null,
              }))}
              locale={locale}
              maxRows={9}
            />
          </ChartCard>
        ) : null}

        {tier === "guest" ? (
          <LockedCard
            title={t("locations.venueTypeTitle")}
            message={td("data.lockedVenueType")}
            source="locations-venue-type"
          />
        ) : venueTypes ? (
          <ChartCard
            title={t("locations.venueTypeTitle")}
            subtitle={venueTypes.label}
            table={
              <DataTable
                caption={td("data.tableCaption", { title: t("locations.venueTypeTitle") })}
                columns={[td("data.filterVenueType"), venueTypes.label, td("data.share")]}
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
          </ChartCard>
        ) : null}
      </div>
    </main>
  );
}

export default function LocationsPage() {
  return (
    <Suspense>
      <NetworkHostProvider>
        <LocationsPageContent />
      </NetworkHostProvider>
    </Suspense>
  );
}
