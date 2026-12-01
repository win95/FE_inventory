// Mạng lưới địa điểm (R2-2) — viết lại trên Data API v1 sau khi BE xóa
// /api/network-stats, /api/coverage và SSE /api/events/stats (r2 b5716411).
// - KPI từ GET /v1/snapshot (7 ngày): connections, venues, partners,
//   provinces_covered.
// - Xếp hạng tỉnh: GET /v1/breakdown by=province (guest được).
// - Phân bổ loại địa điểm: by=venue_type (lead trở lên) — guest thấy ổ
//   khóa, KHÔNG fetch.
// Bỏ danh sách địa điểm chi tiết (v1 không có endpoint đó) và SSE;
// không còn AdvertiserAuthModal ở trang này.

"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { filterQuery } from "@/components/data/DataFilters";
import LockedCard from "@/components/data/LockedCard";
import {
  BarChart,
  ChartCard,
  DataTable,
  DonutChart,
} from "@/components/data/charts";
import type {
  BreakdownResponse,
  DataTier,
  SnapshotResponse,
} from "@/lib/data-api";
import {
  fetchBreakdown,
  fetchSnapshot,
  getDataTier,
} from "@/lib/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";
import { withLocale } from "@/lib/i18n";

function LocationsPageContent() {
  const { locale, t } = useLocale();
  const [tier, setTier] = useState<DataTier | null>(null);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [provinces, setProvinces] = useState<BreakdownResponse | null>(null);
  const [venueTypes, setVenueTypes] = useState<BreakdownResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { tier: detected } = await getDataTier();
      if (cancelled) return;
      setTier(detected);
      try {
        const { from, to } = filterQuery({ days: 7, region: "", venue_type: "", province: "" });
        const [snap, prov] = await Promise.all([
          fetchSnapshot(7),
          fetchBreakdown({ metric: "connections", by: "province", from, to }),
        ]);
        if (cancelled) return;
        setSnapshot(snap);
        setProvinces(prov);
        if (detected !== "guest") {
          const vt = await fetchBreakdown({
            metric: "connections",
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
          {t("data.updatedAt", {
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
            {t("data.retry")}
          </button>
        </div>
      ) : null}
      {!snapshot && !error ? <p className="mt-6 text-gray-600">{t("locations.loading")}</p> : null}

      {snapshot ? (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {[
            [snapshot.labels.connections ?? t("data.metric"), snapshot.connections],
            [snapshot.labels.venues ?? t("data.metric"), snapshot.venues],
            [snapshot.labels.partners ?? t("data.metric"), snapshot.partners],
            [t("data.provincesCovered"), snapshot.provinces_covered],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
              <p className="text-sm text-gray-600">{label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-gray-900 sm:text-3xl">
                {formatNumber(Number(value), locale)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {provinces ? (
          <ChartCard
            title={t("locations.topProvincesTitle")}
            subtitle={provinces.label}
            table={
              <DataTable
                caption={t("data.tableCaption", { title: t("locations.topProvincesTitle") })}
                columns={[t("data.rank"), t("data.province"), provinces.label, t("data.share")]}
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
                {provinces.other.label}: {formatNumber(provinces.other.value, locale)}
              </p>
            ) : null}
          </ChartCard>
        ) : null}

        {tier === "guest" ? (
          <LockedCard
            title={t("locations.venueTypeTitle")}
            message={t("data.lockedVenueType")}
            source="locations-venue-type"
          />
        ) : venueTypes ? (
          <ChartCard
            title={t("locations.venueTypeTitle")}
            subtitle={venueTypes.label}
            table={
              <DataTable
                caption={t("data.tableCaption", { title: t("locations.venueTypeTitle") })}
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
          </ChartCard>
        ) : null}
      </div>
    </main>
  );
}

export default function LocationsPage() {
  return (
    <Suspense>
      <LocationsPageContent />
    </Suspense>
  );
}
