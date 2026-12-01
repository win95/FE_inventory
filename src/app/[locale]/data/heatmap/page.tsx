// Trang Data — Bản đồ nhiệt (R2-2, FE 59).
//
// MapLibre GL + deck.gl (đã cài: maplibre-gl, @deck.gl/*, h3-js):
// - Theo tỉnh (guest trở lên): bong bóng ScatterplotLayer, vị trí từ
//   bảng centroid gần đúng (lib/data/province-centroids).
// - Ô H3 cấp 7 (lead trở lên): H3HexagonLayer, hình học suy từ index
//   h3 (deck tự đổi sang polygon — không tọa độ thô nào được trả).
// - Ô H3 cấp 8: lead có khu vực đã chọn hoặc account kèm scope
//   region/province; FE không biết lead đã chọn khu vực chưa nên coi
//   lead là khóa (mở lead form), account phải chọn khu vực trước.
// Tooltip khi hover + bay tới tỉnh đã chọn. Bảng dữ liệu thay thế
// bên dưới (FE 61): H3 gộp theo tỉnh để hiện bảng.

"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import DataFilters, {
  parseFilterValues,
} from "@/components/data/DataFilters";
import LockedCard from "@/components/data/LockedCard";
import { ChartCard, DataTable } from "@/components/data/charts";
import type { DataTier, HexesResponse, MetaResponse } from "@/lib/data-api";
import { fetchHexes, fetchMeta, getDataTier } from "@/lib/data-api";
import { formatNumber } from "@/lib/format";
import { useLocale } from "@/components/LocaleProvider";
import { useOpenLead } from "@/components/LeadContext";

const HeatmapMap = dynamic(() => import("@/components/data/HeatmapMap"), {
  ssr: false,
  loading: () => <MapLoading />,
});

function MapLoading() {
  const { t } = useLocale();
  return <p className="text-gray-600">{t("data.loading")}</p>;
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

type Res = "province" | 7 | 8;

function HeatmapPageContent() {
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();
  const openLead = useOpenLead();
  const [tier, setTier] = useState<DataTier | null>(null);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [res, setRes] = useState<Res>("province");
  const [hexes, setHexes] = useState<HexesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<string | null>(null);

  const filters = tier ? parseFilterValues(searchParams, tier) : null;

  const resLocked = (r: Res): boolean => {
    if (!tier) return false;
    if (r === 7) return tier === "guest";
    if (r === 8) return tier !== "account";
    return false;
  };
  const needsScope =
    res === 8 && filters !== null && !filters.region && !filters.province;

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
    if (!tier || !filters) return;
    if (resLocked(res) || needsScope) return;
    let cancelled = false;
    // Không setLoading(true) ở đây (lint react-hooks/set-state-in-effect):
    // lần tải đầu loading đã true; khi đổi độ phân giải/bộ lọc thì giữ
    // bản đồ cũ tới khi dữ liệu mới về.
    (async () => {
      try {
        const data = await fetchHexes({
          // Province mode = bỏ trống res (BE: res int|None).
          res: res === "province" ? undefined : res,
          region: filters.region || undefined,
          province: filters.province || undefined,
        });
        if (!cancelled) setHexes(data);
        if (!cancelled) setError(null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : t("data.loadFailed"));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, res, searchParams, locale]);

  // Bảng thay thế (FE 61): tỉnh → trực tiếp; H3 → gộp theo tỉnh.
  const tableRows = useMemo(() => {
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

  const connectionsLabel =
    meta?.metrics.find((m) => m.key === "connections")?.label ?? t("data.metric");
  const venuesLabel =
    meta?.metrics.find((m) => m.key === "venues")?.label ?? t("data.metric");

  const resChip = (r: Res, label: string) => {
    const locked = resLocked(r);
    const active = res === r && !locked;
    return (
      <button
        key={String(r)}
        type="button"
        onClick={() =>
          locked ? openLead(`data-heatmap-res-${r}`) : setRes(r)
        }
        className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
          active
            ? "border-green-700 bg-green-700 text-white"
            : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
        } ${locked ? "border-dashed text-gray-500" : ""}`}
      >
        {locked ? <LockIcon /> : null} {label}
      </button>
    );
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
        {t("data.heatmapTitle")}
      </h1>
      <p className="mt-2 text-gray-600">{t("data.heatmapSubtitle")}</p>

      <div className="mt-6">
        {tier && filters ? <DataFilters meta={meta} tier={tier} values={filters} /> : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-gray-600">{t("data.heatmapRes")}:</span>
        {resChip("province", t("data.heatmapResProvince"))}
        {resChip(7, t("data.heatmapRes7"))}
        {resChip(8, t("data.heatmapRes8"))}
        <label className="ml-2 flex items-center gap-2 text-xs font-medium text-gray-600">
          {t("data.heatmapFlyTo")}
          <select
            value={flyTo ?? ""}
            onChange={(e) => setFlyTo(e.target.value || null)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label={t("data.heatmapFlyTo")}
          >
            <option value="">—</option>
            {(meta?.dimensions.provinces ?? []).map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4">
        {tier && resLocked(res) ? (
          <LockedCard
            title={
              res === 7 ? t("data.heatmapRes7") : t("data.heatmapRes8")
            }
            message={t("data.lockedHex")}
            source={`data-heatmap-res-${res}`}
          />
        ) : needsScope ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            {t("data.heatmapRes8")} — {t("data.filterRegion")}/{t("data.filterProvince")}:{" "}
            {t("data.noDataNote")}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        ) : (
          <HeatmapMap
            cells={hexes?.cells ?? []}
            res={res}
            flyTo={flyTo}
            labels={{ connections: connectionsLabel, venues: venuesLabel }}
          />
        )}
      </div>
      {hexes ? (
        <p className="mt-3 text-sm text-gray-500">
          {t("data.updatedAt", { date: hexes.asOf.date ?? hexes.date })}
          {hexes.other
            ? ` · ${t("data.groupedProvinces", { count: formatNumber(hexes.other.grouped, locale) })}`
            : ""}
        </p>
      ) : null}

      {hexes && tableRows.length > 0 ? (
        <div className="mt-4">
          <ChartCard
            title={t("data.heatmapTitle")}
            table={
              <DataTable
                caption={t("data.tableCaption", { title: t("data.heatmapTitle") })}
                columns={[t("data.province"), connectionsLabel, venuesLabel]}
                rows={tableRows.map((r) => [
                  r.label,
                  formatNumber(r.connections, locale),
                  formatNumber(r.venues, locale),
                ])}
              />
            }
          >
            <p className="text-sm text-gray-600">{t("data.heatmapHint")}</p>
            <p className="mt-1 text-sm text-gray-600">
              {formatNumber(tableRows.length, locale)} {t("data.province")} ·{" "}
              {formatNumber(
                tableRows.reduce((s, r) => s + r.connections, 0),
                locale,
              )}{" "}
              {connectionsLabel}
            </p>
          </ChartCard>
        </div>
      ) : null}
    </main>
  );
}

export default function DataHeatmapPage() {
  return (
    <Suspense>
      <HeatmapPageContent />
    </Suspense>
  );
}
