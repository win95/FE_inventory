// Sidebar trái trang /data Radar: danh sách view, bật/tắt lớp bản đồ,
// chú giải mật độ, độ mới dữ liệu. Thu gọn được (icon-only trên desktop,
// overlay/drawer trên mobile). KHÔNG có mục arcs (D2: arcs bỏ hẳn).

"use client";

import { BookOpen, Compass, Flame, LayoutDashboard, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import type { DashboardView } from "@/lib/data-dashboard-store";
import { useDataDashboard } from "@/lib/data-dashboard-store";
import { densityCss } from "@/lib/data/radar-scale";
import { useLocale } from "../LocaleProvider";
import { Switch } from "@/components/shadcn-ui/switch";
import { formatCompact, formatDate } from "@/lib/format";

const VIEW_ICONS = {
  overview: LayoutDashboard,
  explorer: Compass,
  heatmap: Flame,
  methodology: BookOpen,
} as const;

const VIEW_TITLE_KEYS = {
  overview: "data.title",
  explorer: "data.explorerTitle",
  heatmap: "data.heatmapTitle",
  methodology: "data.methodologyTitle",
} as const;

export default function RadarSidebar({
  view,
  onViewChange,
  asOf,
  maxConnections,
  res,
  onResChange,
  resLocked,
  mobileOpen,
  onCloseMobile,
}: {
  view: DashboardView;
  onViewChange: (v: DashboardView) => void;
  /** Ngày cập nhật dữ liệu (asOf) — null khi chưa tải. */
  asOf: string | null;
  /** Giá trị connections lớn nhất đang hiển thị (cho chú giải). */
  maxConnections: number;
  /** Độ phân giải H3 của view heatmap. */
  res: "province" | 7 | 8;
  onResChange: (r: "province" | 7 | 8) => void;
  resLocked: (r: "province" | 7 | 8) => boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { locale, t } = useLocale();
  const sidebarOpen = useDataDashboard((s) => s.sidebarOpen);
  const setSidebarOpen = useDataDashboard((s) => s.setSidebarOpen);
  const layers = useDataDashboard((s) => s.layers);
  const toggleLayer = useDataDashboard((s) => s.toggleLayer);

  const showLayers = view === "overview" || view === "heatmap";
  const legendStops = [0, 0.25, 0.5, 0.75, 1];

  const content = (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-3">
      <div>
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
          {t("data.title")}
        </p>
        <nav className="mt-2 space-y-0.5" aria-label={t("data.title")}>
          {(Object.keys(VIEW_ICONS) as DashboardView[]).map((v) => {
            const Icon = VIEW_ICONS[v];
            const active = view === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => {
                  onViewChange(v);
                  onCloseMobile();
                }}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-xs font-medium ${
                  active
                    ? "bg-neutral-800 text-neutral-100"
                    : "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {sidebarOpen || mobileOpen ? (
                  <span className="truncate">{t(VIEW_TITLE_KEYS[v])}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {showLayers && (sidebarOpen || mobileOpen) ? (
        <div>
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {t("data.radar.layers")}
          </p>
          <div className="mt-2 space-y-2.5">
            {(
              [
                ["nodes", "data.radar.layerNodes"],
                ["hexes", "data.radar.layerHexes"],
                ["heatmap", "data.radar.layerHeatmap"],
              ] as const
            ).map(([key, labelKey]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between gap-2 px-1 text-xs text-neutral-300"
              >
                {t(labelKey)}
                <Switch
                  checked={layers[key]}
                  onCheckedChange={() => toggleLayer(key)}
                  aria-label={t(labelKey)}
                />
              </label>
            ))}
          </div>

          {view === "heatmap" ? (
            <div className="mt-4">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {t("data.heatmapRes")}
              </p>
              <div className="mt-2 flex gap-1.5">
                {(
                  [
                    ["province", "data.heatmapResProvince"],
                    [7, "data.heatmapRes7"],
                    [8, "data.heatmapRes8"],
                  ] as const
                ).map(([r, labelKey]) => {
                  const locked = resLocked(r);
                  const active = res === r && !locked;
                  return (
                    <button
                      key={String(r)}
                      type="button"
                      disabled={locked}
                      onClick={() => onResChange(r)}
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-green-500 bg-green-500/15 text-green-300"
                          : "border-neutral-700 text-neutral-300 hover:bg-neutral-800"
                      }`}
                    >
                      {t(labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              {t("data.radar.legend")} — {t("data.radar.legendDensity")}
            </p>
            <div
              className="mt-2 h-2 w-full rounded-full"
              style={{
                background: `linear-gradient(90deg, ${legendStops
                  .map(
                    (s) =>
                      `${densityCss(Math.max(1, Math.round(maxConnections * s)), Math.max(maxConnections, 2))} ${s * 100}%`,
                  )
                  .join(", ")})`,
              }}
              aria-hidden="true"
            />
            <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
              <span>{t("data.radar.legendLow")}</span>
              <span>
                {formatCompact(Math.max(maxConnections, 1), locale)} {t("data.radar.legendHigh")}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {asOf && (sidebarOpen || mobileOpen) ? (
        <div className="mt-auto border-t border-neutral-800 pt-3">
          <p className="px-1 text-[11px] text-neutral-500">
            {t("data.radar.freshness")}: {formatDate(asOf, locale)}
          </p>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {/* Desktop: cố định, thu gọn thành icon-only. */}
      <aside
        className={`hidden shrink-0 border-r border-neutral-800 bg-neutral-950 transition-all duration-200 md:block ${
          sidebarOpen ? "w-60" : "w-14"
        }`}
        aria-label={t("data.title")}
      >
        <div className="flex justify-end p-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
            aria-label={
              sidebarOpen
                ? t("data.radar.collapseSidebar")
                : t("data.radar.expandSidebar")
            }
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>
        </div>
        {content}
      </aside>

      {/* Mobile: overlay/drawer. */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t("data.radar.detailClose")}
            onClick={onCloseMobile}
            className="absolute inset-0 bg-black/60"
          />
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-neutral-800 bg-neutral-950">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-800"
                aria-label={t("data.radar.detailClose")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {content}
          </aside>
        </div>
      ) : null}
    </>
  );
}
