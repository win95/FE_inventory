// Top bar trang /data Radar: brand, nav 4 view, tìm tỉnh, khoảng thời
// gian, bộ lọc, chia sẻ/nhúng/CSV/PNG. Nền tối, compact. Dùng shadcn/ui
// (Tabs, Select, Dialog, Button, Tooltip) — chỉ trong trang này.

"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Link2, Menu, Search, Share2 } from "lucide-react";
import type { DataFilterValues } from "./DataFilters";
import { CULTURE_TYPE_LABEL_KEYS } from "./DataFilters";
import type {
  DataTier,
  MetaResponse,
  TimeseriesResponse,
  TopProvincesResponse,
} from "@/lib/data-api";
import { CULTURE_TYPES, TIER_MAX_DAYS } from "@/lib/data-api";
import type { DashboardView } from "@/lib/data-dashboard-store";
import { useLocale } from "../LocaleProvider";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/shadcn-ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/shadcn-ui/tooltip";

const DAY_OPTIONS = [7, 30, 90, 365];
const DAY_LABEL_KEYS = {
  7: "data.filterDays7",
  30: "data.filterDays30",
  90: "data.filterDays90",
  365: "data.filterDays365",
} as const;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RadarTopBar({
  view,
  onViewChange,
  tier,
  meta,
  filters,
  onFilterChange,
  showFilters,
  onToggleFilters,
  onSearchProvince,
  shareUrl,
  embedUrl,
  trend,
  provinces,
  chartRef,
  onToggleSidebar,
}: {
  view: DashboardView;
  onViewChange: (v: DashboardView) => void;
  tier: DataTier;
  meta: MetaResponse | null;
  filters: DataFilterValues;
  onFilterChange: (patch: Partial<DataFilterValues>) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  onSearchProvince: (code: string) => void;
  shareUrl: string;
  embedUrl: string;
  trend: TimeseriesResponse | null;
  provinces: TopProvincesResponse | null;
  chartRef: React.RefObject<HTMLDivElement | null>;
  onToggleSidebar: () => void;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [copied, setCopied] = useState<"link" | "embed" | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const maxDays = TIER_MAX_DAYS[tier];
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return (meta?.dimensions.provinces ?? [])
      .filter((p) => p.label.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, meta]);

  const copyText = async (text: string, which: "link" | "embed") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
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
          `views,${p.period},${p.value},${p.prev_value ?? ""},${p.diff_pct ?? ""}`,
      ),
      ``,
      `province,views,places`,
      ...provinces.provinces.map(
        (p) => `${p.province_name},${p.views},${p.places}`,
      ),
    ];
    downloadBlob(
      new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }),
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
      ctx.fillStyle = "#0c0c0c";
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

  const viewTab = (v: DashboardView, label: string) => (
    <TabsTrigger
      key={v}
      value={v}
      className="px-3 py-1.5 text-xs data-[state=active]:bg-neutral-800 data-[state=active]:text-neutral-100"
    >
      {label}
    </TabsTrigger>
  );

  const filterSelect = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    options: { code: string; label: string }[],
    allLabel: string,
  ) => (
    <label className="flex items-center gap-2 text-xs text-neutral-400">
      {label}
      <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
        <SelectTrigger className="h-8 w-44 border-neutral-700 bg-neutral-900 text-xs text-neutral-200">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{allLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.code} value={o.code}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );

  return (
    <header className="sticky top-16 z-30 border-b border-[#222222] bg-[#0f0f0f]">
      <div className="flex min-h-12 flex-wrap items-center gap-2 px-3 py-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-neutral-300 hover:bg-neutral-800"
                onClick={onToggleSidebar}
                aria-label={t("data.radar.expandSidebar")}
              >
                <Menu className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("data.radar.expandSidebar")}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <p className="hidden text-sm font-bold tracking-tight text-neutral-100 sm:block">
          AWING <span className="text-green-400">Data</span>
        </p>
        <Tabs
          value={view}
          onValueChange={(v) => onViewChange(v as DashboardView)}
          className="ml-1"
        >
          {/* flex-wrap + h-auto: ở 390px 3 tab không vừa 1 hàng (TabsList
              mặc định inline-flex w-fit không wrap → tràn). */}
          <TabsList className="h-auto flex-wrap justify-start bg-[#141414] p-0.5">
            {viewTab("overview", t("data.title"))}
            {viewTab("explorer", t("data.explorerTitle"))}
            {viewTab("heatmap", t("data.heatmapTitle"))}
          </TabsList>
        </Tabs>

        <div className="relative ml-auto" ref={searchRef}>
          <div className="flex items-center gap-1.5 rounded-md border border-neutral-700 bg-neutral-900 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
              placeholder={t("data.radar.searchProvince")}
              aria-label={t("data.radar.searchProvince")}
              className="w-32 bg-transparent text-xs text-neutral-200 outline-none placeholder:text-neutral-500 sm:w-44"
            />
          </div>
          {searchOpen && query.trim() ? (
            <ul className="absolute right-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-md border border-neutral-700 bg-neutral-900 py-1 shadow-lg">
              {searchResults.length === 0 ? (
                <li className="px-3 py-2 text-xs text-neutral-500">
                  {t("data.radar.noProvinceFound")}
                </li>
              ) : (
                searchResults.map((p) => (
                  <li key={p.code}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        onSearchProvince(p.code);
                        setQuery("");
                        setSearchOpen(false);
                      }}
                      className="block w-full px-3 py-2 text-left text-xs text-neutral-200 hover:bg-neutral-800"
                    >
                      {p.label}
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>

        <Select
          value={String(filters.days)}
          onValueChange={(v) => onFilterChange({ days: Number(v) })}
        >
          <SelectTrigger
            className="h-8 w-28 border-neutral-700 bg-neutral-900 text-xs text-neutral-200"
            aria-label={t("data.filterTime")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAY_OPTIONS.filter((d) => d <= maxDays).map((d) => (
              <SelectItem key={d} value={String(d)}>
                {t(DAY_LABEL_KEYS[d as keyof typeof DAY_LABEL_KEYS])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="hidden rounded-full border border-neutral-700 px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-neutral-400 md:block">
          {tier}
        </span>

        <Dialog>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 border-neutral-700 bg-neutral-900 text-xs text-neutral-200 hover:bg-neutral-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("data.shareTitle")}</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950 text-neutral-200">
            <DialogHeader>
              <DialogTitle>{t("data.radar.shareDialogTitle")}</DialogTitle>
              <DialogDescription className="text-neutral-400">
                {t("data.radar.shareDialogDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyText(shareUrl, "link")}
                className="border-neutral-700 bg-neutral-900 text-xs"
              >
                <Link2 className="h-3.5 w-3.5" />
                {copied === "link" ? t("data.linkCopied") : t("data.copyLink")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  copyText(
                    `<iframe src="${embedUrl}" width="100%" height="420" frameborder="0" title="AWING Data"></iframe>`,
                    "embed",
                  )
                }
                className="border-neutral-700 bg-neutral-900 text-xs"
              >
                {copied === "embed" ? t("data.embedCopied") : t("data.embedCode")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push(embedUrl)}
                className="border-neutral-700 bg-neutral-900 text-xs"
              >
                {t("data.openEmbed")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadCsv}
                disabled={!trend || !provinces}
                className="border-neutral-700 bg-neutral-900 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {t("data.downloadCsv")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadPng}
                disabled={!trend}
                className="border-neutral-700 bg-neutral-900 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {t("data.downloadPng")}
              </Button>
            </div>
            <p className="text-xs text-neutral-500">{t("data.exportNote")}</p>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-[#222222] px-3 py-2">
        <button
          type="button"
          onClick={onToggleFilters}
          className="text-xs font-medium text-neutral-400 hover:text-neutral-200"
          aria-expanded={showFilters}
        >
          {showFilters ? t("data.radar.hideFilters") : t("data.radar.showFilters")}
        </button>
        {showFilters ? (
          <>
            {filterSelect(
              t("data.filterRegion"),
              filters.region,
              (v) => onFilterChange({ region: v }),
              (meta?.dimensions.regions ?? []).map((r) => ({
                code: r.code,
                label: r.label,
              })),
              t("data.filterAllRegions"),
            )}
            {tier !== "guest" &&
              filterSelect(
                t("data.filterVenueType"),
                filters.venue_type,
                (v) => onFilterChange({ venue_type: v }),
                (meta?.dimensions.venue_types ?? []).map((v) => ({
                  code: v.code,
                  label: v.label,
                })),
                t("data.filterAllVenueTypes"),
              )}
            {filterSelect(
              t("data.filterProvince"),
              filters.province,
              (v) => onFilterChange({ province: v }),
              (meta?.dimensions.provinces ?? []).map((p) => ({
                code: p.code,
                label: p.label,
              })),
              t("data.filterAllProvinces"),
            )}
            {/* Loại hình văn hóa (Wikidata, CC0) — taxonomy riêng, mở
                cho mọi tầng (kể cả guest), khác venue_type (lead+). */}
            {filterSelect(
              t("data.filterCultureType"),
              filters.culture_type,
              (v) => onFilterChange({ culture_type: v }),
              CULTURE_TYPES.map((ct) => ({
                code: ct,
                label: t(CULTURE_TYPE_LABEL_KEYS[ct]),
              })),
              t("data.filterAllCultureTypes"),
            )}
            {(filters.region || filters.venue_type || filters.province || filters.culture_type || filters.days !== 30) && (
              <button
                type="button"
                onClick={() =>
                  onFilterChange({ days: 30, region: "", venue_type: "", province: "", culture_type: "" })
                }
                className="rounded-md border border-neutral-700 px-2 py-1.5 text-xs text-neutral-300 hover:bg-neutral-800"
              >
                {t("data.filterReset")}
              </button>
            )}
          </>
        ) : null}
      </div>
    </header>
  );
}
