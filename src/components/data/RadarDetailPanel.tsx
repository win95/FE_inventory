// Panel chi tiết phải cho trang /network Radar: tỉnh hoặc ô H3 đã chọn.
// Tỉnh: views, places, tỉ trọng + sparkline xu hướng (fetch
// timeseries riêng cho tỉnh đó — dữ liệu thật, không bịa). Ô H3: cell +
// tỉnh + connections/venues. Mobile: bottom sheet. Motion slide-in.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { MapSelection } from "@/lib/data-dashboard-store";
import { useDataDashboard } from "@/lib/data-dashboard-store";
import { provinceSlug } from "@/lib/data/province-centroids";
import type { DataTier, TimeseriesResponse } from "@/lib/data-api";
import { fetchTimeseries } from "@/lib/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import { maxOf, minOf } from "@/lib/utils";
import { useLocale } from "../LocaleProvider";
import { Button } from "@/components/shadcn-ui/button";
import LockedCard from "./LockedCard";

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
  lockedSelection,
  from,
  to,
  tier,
  onFilterProvince,
}: {
  selection: MapSelection;
  /** Tỉnh guest vừa bấm trên bản đồ (dữ liệu khóa): panel mở với
      LockedCard thay vì im lặng không mở. Chỉ tỉnh, không ô H3
      (guest không thấy lớp H3). */
  lockedSelection?: MapSelection | null;
  /** from/to hiện tại (cho trend của tỉnh). */
  from: string;
  to: string;
  /** Tầng hiện tại — guest KHÔNG fetch sparkline views (nội dung khóa). */
  tier: DataTier;
  /** Lọc timeline theo tỉnh đã chọn (đặt province vào URL). */
  onFilterProvince: (code: string) => void;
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
    if (!provinceCode || tier === "guest") return;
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
  }, [provinceCode, from, to, tier]);

  const shownTrend = trend?.code === provinceCode ? trend.data : null;

  const show = detailOpen && selection !== null;
  const showLocked =
    detailOpen &&
    lockedSelection !== null &&
    lockedSelection !== undefined &&
    lockedSelection.kind === "province";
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
          <div className="flex items-start justify-between gap-2 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {selection.kind === "province"
                  ? t("data.province")
                  : t("data.radar.hexCell")}
              </p>
              <h2 className="mt-0.5 text-base font-bold text-neutral-100">
                {selection.kind === "province"
                  ? selection.label
                  : selection.h3}
              </h2>
              {selection.kind === "hex" ? (
                <p className="text-xs text-neutral-400">{selection.province}</p>
              ) : null}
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

          <dl className="grid grid-cols-2 gap-3 px-4 pb-2">
            <div>
              <dt className="text-[11px] text-neutral-500">
                {t("data.metric")}
              </dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-neutral-100">
                {formatNumber(
                  selection.kind === "province"
                    ? selection.views
                    : selection.connections,
                  locale,
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-neutral-500">
                {t("data.filterVenueType")}
              </dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-neutral-100">
                {formatNumber(
                  selection.kind === "province"
                    ? selection.places
                    : selection.venues,
                  locale,
                )}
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
      {showLocked && lockedSelection && lockedSelection.kind === "province" ? (
        <motion.aside
          key="detail-locked"
          initial={{ x: 320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 320, opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="absolute bottom-0 left-0 right-0 z-20 max-h-[55vh] overflow-y-auto rounded-t-xl border border-neutral-700 bg-neutral-950/95 shadow-xl backdrop-blur md:bottom-auto md:left-auto md:right-3 md:top-3 md:max-h-[calc(100%-1.5rem)] md:w-80 md:rounded-xl"
          aria-label={t("data.radar.detailClose")}
        >
          <div className="flex justify-end p-2 pb-0">
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
              aria-label={t("data.radar.detailClose")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-4 pb-4">
            <LockedCard
              title={lockedSelection.label}
              message={t("data.lockedViews")}
              source="data-detail-province"
              dark
            />
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
