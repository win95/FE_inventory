// Panel chi tiết phải cho trang /network Radar: tỉnh đã chọn.
// Tỉnh: views, places, tỉ trọng + sparkline xu hướng (fetch
// timeseries riêng cho tỉnh đó — dữ liệu thật, không bịa). Mobile:
// bottom sheet. Motion slide-in.
// Views mở cho guest từ 2026-12-07: tỉnh bấm mở panel thường (kèm
// sparkline), không còn panel khóa.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { MapSelection } from "@/lib/data-dashboard-store";
import { useDataDashboard } from "@/lib/data-dashboard-store";
import { provinceSlug } from "@/lib/data/province-centroids";
import type { TimeseriesResponse } from "@/lib/data-api";
import {
  fetchTimeseries,
  isCultureType,
  isTransportType,
} from "@/lib/data-api";
import {
  CULTURE_TYPE_LABEL_KEYS,
  TRANSPORT_TYPE_LABEL_KEYS,
} from "./DataFilters";
import { formatDate, formatNumber } from "@/lib/format";
import { maxOf, minOf } from "@/lib/utils";
import { useLocale } from "../LocaleProvider";
import { Button } from "@/components/shadcn-ui/button";

function Sparkline({
  points,
  label,
}: {
  points: { label: string; value: number }[];
  label: string;
}) {
  if (points.length < 2) return null;
  const W = 280;
  const H = 64;
  const values = points.map((p) => p.value);
  const min = minOf(values);
  const max = maxOf(values);
  const span = max - min || 1;
  const path = points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${((i * W) / (points.length - 1)).toFixed(1)},${(H - 6 - ((p.value - min) / span) * (H - 12)).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      className="h-16 w-full"
    >
      <path d={path} fill="none" stroke="#4ade80" strokeWidth="2" />
    </svg>
  );
}

export default function RadarDetailPanel({
  selection,
  from,
  to,
  onFilterProvince,
  provinceLabel,
}: {
  selection: MapSelection;
  /** from/to hiện tại (cho trend của tỉnh). */
  from: string;
  to: string;
  /** Lọc timeline theo tỉnh đã chọn (đặt province vào URL). */
  onFilterProvince: (code: string) => void;
  /** Nhãn tỉnh từ mã (meta) cho điểm văn hóa — fallback là mã. */
  provinceLabel?: (code: string) => string;
}) {
  const { locale, t } = useLocale();
  const detailOpen = useDataDashboard((s) => s.detailOpen);
  const clearSelection = useDataDashboard((s) => s.clearSelection);
  // Trend gắn với mã tỉnh đã fetch — đổi tỉnh thì trend cũ không hiện
  // nhầm dưới tiêu đề tỉnh mới (không setState đồng bộ trong effect).
  const [trend, setTrend] = useState<{
    code: string;
    data: TimeseriesResponse;
  } | null>(null);

  const provinceCode =
    selection?.kind === "province" ? selection.code : null;

  useEffect(() => {
    if (!provinceCode) return;
    let cancelled = false;
    (async () => {
      try {
        const ts = await fetchTimeseries({
          metric: "views",
          from,
          to,
          province: provinceCode,
          granularity: "day",
        });
        if (!cancelled) setTrend({ code: provinceCode, data: ts });
      } catch {
        if (!cancelled) setTrend(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [provinceCode, from, to]);

  const shownTrend = trend?.code === provinceCode ? trend.data : null;

  // Nhãn loại hình cho điểm văn hóa (slug lạ ngoài contract → hiện slug).
  const culturePoint =
    selection?.kind === "culture" ? selection.point : null;
  const cultureLabel = culturePoint
    ? isCultureType(culturePoint.type)
      ? t(CULTURE_TYPE_LABEL_KEYS[culturePoint.type])
      : culturePoint.type
    : null;
  const transportPoint =
    selection?.kind === "transport" ? selection.point : null;
  const transportLabel = transportPoint
    ? isTransportType(transportPoint.type)
      ? t(TRANSPORT_TYPE_LABEL_KEYS[transportPoint.type])
      : transportPoint.type
    : null;

  const show = detailOpen && selection !== null;
  return (
    <AnimatePresence>
      {show && selection ? (
        <motion.aside
          key="detail"
          initial={{ x: 320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 320, opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="absolute bottom-0 left-0 right-0 z-20 max-h-[55vh] overflow-y-auto rounded-t-xl border border-neutral-700 bg-neutral-950/95 shadow-xl backdrop-blur md:bottom-auto md:left-auto md:right-3 md:top-3 md:max-h-[calc(100%-1.5rem)] md:w-80 md:rounded-xl"
          aria-label={t("data.radar.detailClose")}
        >
          {/* Viền cam trên cùng: highlight selection (mở từ bấm bản đồ hay deep link). */}
          <div aria-hidden="true" className="h-1 shrink-0 bg-orange-500" />
          <div className="flex items-start justify-between gap-2 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {selection.kind === "province"
                  ? t("data.province")
                  : selection.kind === "transport"
                    ? transportLabel
                    : cultureLabel}
              </p>
              <h2 className="mt-0.5 text-base font-bold text-neutral-100">
                {selection.kind === "province"
                  ? selection.label
                  : selection.point.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              aria-label={t("data.radar.detailClose")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selection.kind === "province" ? (
            <dl className="grid grid-cols-2 gap-3 px-4 pb-2">
              <div>
                <dt className="text-[11px] text-neutral-500">
                  {t("data.metric")}
                </dt>
                <dd className="mt-0.5 text-lg font-bold tabular-nums text-neutral-100">
                  {formatNumber(selection.views, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-neutral-500">
                  {t("data.filterVenueType")}
                </dt>
                <dd className="mt-0.5 text-lg font-bold tabular-nums text-neutral-100">
                  {formatNumber(selection.places, locale)}
                </dd>
              </div>
              {selection.kind === "province" && selection.sharePct !== null ? (
                <div>
                  <dt className="text-[11px] text-neutral-500">{t("data.share")}</dt>
                  <dd className="mt-0.5 text-lg font-bold tabular-nums text-neutral-100">
                    {formatNumber(selection.sharePct, locale, 1)}%
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {/* Điểm văn hóa (Wikidata, CC0): không có views/places hay
              trend — tên, loại, tỉnh, đơn vị hành chính, link nguồn
              từng bản ghi + attribution. Dữ liệu cộng đồng, không phải
              nguồn chính thức. */}
          {selection.kind === "culture" ? (
            <div className="px-4 pb-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500">
                    {t("data.filterCultureType")}
                  </dt>
                  <dd className="text-right font-medium text-neutral-100">
                    {cultureLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500">{t("data.province")}</dt>
                  <dd className="text-right font-medium text-neutral-100">
                    {provinceLabel
                      ? provinceLabel(selection.point.province_code)
                      : selection.point.province_code}
                  </dd>
                </div>
                {selection.point.admin_unit ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-neutral-500">
                      {t("data.cultureAdminUnit")}
                    </dt>
                    <dd className="text-right font-medium text-neutral-100">
                      {selection.point.admin_unit}
                    </dd>
                  </div>
                ) : null}
              </dl>
              <a
                href={selection.point.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block text-xs font-medium text-green-400 underline underline-offset-2 hover:text-green-300"
              >
                {t("data.cultureSourceLink")}
              </a>
              <p className="mt-2 text-xs text-neutral-500">
                {t("data.cultureAttribution")}
              </p>
            </div>
          ) : null}

          {/* Điểm giao thông (OSM, ODbL): tên, loại, tỉnh nếu có, priority, link nguồn + attribution. */}
          {selection.kind === "transport" ? (
            <div className="px-4 pb-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500">
                    {t("data.filterTransportType")}
                  </dt>
                  <dd className="text-right font-medium text-neutral-100">
                    {transportLabel}
                  </dd>
                </div>
                {selection.point.province || selection.point.province_code ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-neutral-500">{t("data.province")}</dt>
                    <dd className="text-right font-medium text-neutral-100">
                      {selection.point.province ??
                        (provinceLabel && selection.point.province_code
                          ? provinceLabel(selection.point.province_code)
                          : selection.point.province_code)}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500">
                    {t("data.transportPriority")}
                  </dt>
                  <dd className="text-right font-medium text-neutral-100">
                    {selection.point.priority}
                  </dd>
                </div>
              </dl>
              <a
                href={selection.point.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block text-xs font-medium text-green-400 underline underline-offset-2 hover:text-green-300"
              >
                {t("data.transportSourceLink")}
              </a>
              <p className="mt-2 text-xs text-neutral-500">
                {t("data.transportAttribution")}
              </p>
            </div>
          ) : null}

          {selection.kind === "province" ? (
            <div className="px-4 pb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {t("data.radar.detailTrend")}
              </p>
              {shownTrend ? (
                <>
                  <Sparkline
                    points={shownTrend.points.map((p) => ({
                      label: p.period,
                      value: p.value,
                    }))}
                    label={shownTrend.label}
                  />
                  <p className="text-xs text-neutral-500">
                    {t("data.updatedAt", {
                      date: formatDate(shownTrend.asOf.updated_at ?? shownTrend.asOf.date, locale),
                    })}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs text-neutral-500">{t("data.noData")}</p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 h-8 border-neutral-700 bg-neutral-900 text-xs text-neutral-200 hover:bg-neutral-800"
                onClick={() => onFilterProvince(selection.code)}
              >
                {t("data.radar.detailViewTrend")}
              </Button>
              <Link
                href={`/${locale}/network/regions/${provinceSlug(selection.code)}`}
                className="mt-2 block text-xs font-medium text-green-400 underline underline-offset-2 hover:text-green-300"
              >
                {t("data.radar.viewRegionPage")}
              </Link>
            </div>
          ) : null}
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
