// Sidebar trái trang /data Radar: danh sách view, bật/tắt lớp bản đồ,
// chú giải mật độ, độ mới dữ liệu. Thu gọn được (icon-only trên desktop,
// overlay/drawer trên mobile). KHÔNG có mục arcs (D2: arcs bỏ hẳn).

"use client";

import { Compass, LayoutDashboard, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import type { DashboardView } from "@/lib/data-dashboard-store";
import { useDataDashboard } from "@/lib/data-dashboard-store";
import { CULTURE_TYPES, TRANSPORT_TYPES } from "@/lib/data-api";
import {
  CULTURE_TYPE_LABEL_KEYS,
  TRANSPORT_TYPE_LABEL_KEYS,
} from "./DataFilters";
import { useLocale } from "../LocaleProvider";
import { Switch } from "@/components/shadcn-ui/switch";
import { formatDate } from "@/lib/format";

const VIEW_ICONS = {
  overview: LayoutDashboard,
  explorer: Compass,
} as const;

const VIEW_TITLE_KEYS = {
  overview: "data.title",
  explorer: "data.explorerTitle",
} as const;

export default function RadarSidebar({
  view,
  onViewChange,
  asOf,
  cultureType,
  onCultureTypeChange,
  transportType,
  onTransportTypeChange,
  mobileOpen,
  onCloseMobile,
}: {
  view: DashboardView;
  onViewChange: (v: DashboardView) => void;
  /** Ngày cập nhật dữ liệu (asOf) — null khi chưa tải. */
  asOf: string | null;
  /** Loại hình văn hóa đang lọc ("" = tất cả) — taxonomy riêng, mở cho mọi tầng. */
  cultureType: string;
  onCultureTypeChange: (v: string) => void;
  /** Loại hình giao thông đang lọc ("" = tất cả) — taxonomy riêng, mở cho mọi tầng. */
  transportType: string;
  onTransportTypeChange: (v: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { locale, t } = useLocale();
  const sidebarOpen = useDataDashboard((s) => s.sidebarOpen);
  const setSidebarOpen = useDataDashboard((s) => s.setSidebarOpen);
  const layers = useDataDashboard((s) => s.layers);
  const toggleLayer = useDataDashboard((s) => s.toggleLayer);

  const showLayers = view === "overview";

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
            <label className="flex cursor-pointer items-center justify-between gap-2 px-1 text-xs text-neutral-300">
              {t("data.radar.layerCulture")}
              <Switch
                checked={layers.culture}
                onCheckedChange={() => toggleLayer("culture")}
                aria-label={t("data.radar.layerCulture")}
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 px-1 text-xs text-neutral-300">
              {t("data.radar.layerTransport")}
              <Switch
                checked={layers.transport}
                onCheckedChange={() => toggleLayer("transport")}
                aria-label={t("data.radar.layerTransport")}
              />
            </label>
          </div>

          {/* Loại hình văn hóa — nhóm cùng layer Culture Points, chỉ hiện khi layer bật. */}
          {layers.culture ? (
            <label className="mt-3 block px-1 text-xs text-neutral-300">
              <span className="mb-1 block">{t("data.filterCultureType")}</span>
              <select
                value={cultureType}
                onChange={(e) => onCultureTypeChange(e.target.value)}
                className="h-8 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 text-xs text-neutral-200"
                aria-label={t("data.filterCultureType")}
              >
                <option value="">{t("data.filterAllCultureTypes")}</option>
                {CULTURE_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {t(CULTURE_TYPE_LABEL_KEYS[ct])}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {/* Loại hình giao thông — nhóm cùng layer Transport, chỉ hiện khi layer bật. */}
          {layers.transport ? (
            <label className="mt-3 block px-1 text-xs text-neutral-300">
              <span className="mb-1 block">{t("data.filterTransportType")}</span>
              <select
                value={transportType}
                onChange={(e) => onTransportTypeChange(e.target.value)}
                className="h-8 w-full rounded-md border border-neutral-700 bg-neutral-900 px-2 text-xs text-neutral-200"
                aria-label={t("data.filterTransportType")}
              >
                <option value="">{t("data.filterAllTransportTypes")}</option>
                {TRANSPORT_TYPES.map((tt) => (
                  <option key={tt} value={tt}>
                    {t(TRANSPORT_TYPE_LABEL_KEYS[tt])}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}

      {asOf && (sidebarOpen || mobileOpen) ? (
        <div className="mt-auto border-t border-[#222222] pt-3">
          <p className="px-1 font-mono text-[11px] text-neutral-500">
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
        className={`hidden shrink-0 border-r border-[#222222] bg-[#0f0f0f] transition-all duration-200 md:block ${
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
          <aside className="absolute left-0 top-0 h-full w-72 border-r border-[#222222] bg-[#0f0f0f]">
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
