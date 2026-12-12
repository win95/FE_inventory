// Store Zustand cho trang /data thống nhất (Radar).
//
// CHỈ trạng thái giao diện: lớp bản đồ, lựa chọn node, sidebar, panel chi
// tiết. Trạng thái chia sẻ qua URL vẫn ở URL (view, days, region,
// venue_type, province, explorer metric/by/chart) theo mẫu
// cũ (DataFilters + router.replace) để share link được. Dữ liệu API
// (snapshot/timeseries/breakdown/meta) ở state của DataDashboard,
// không đưa vào store — tránh lưu response lớn vào global state.

import { create } from "zustand";
import type { CulturePoint, TransportPoint } from "@/lib/data-api";

export type DashboardView = "overview" | "explorer";

export const DASHBOARD_VIEWS: DashboardView[] = ["overview", "explorer"];

export function parseDashboardView(raw: string | null): DashboardView {
  if (raw === "explorer") return raw;
  return "overview";
}

export interface ProvinceSelection {
  kind: "province";
  code: string;
  label: string;
  /** Lượt xem trong cửa sổ (B4) + số địa điểm ngày cuối cửa sổ. */
  views: number;
  places: number;
  sharePct: number | null;
}

/** Điểm văn hóa (Wikidata, CC0) — mở cho mọi tầng. */
export interface CultureSelection {
  kind: "culture";
  point: CulturePoint;
}

/** Điểm giao thông (OpenStreetMap, ODbL) — mở cho mọi tầng. */
export interface TransportSelection {
  kind: "transport";
  point: TransportPoint;
}

export type MapSelection =
  | ProvinceSelection
  | CultureSelection
  | TransportSelection
  | null;

export interface LayerVisibility {
  /** Điểm văn hóa (Wikidata, CC0) — marker riêng theo tọa độ từng điểm.
      Tô tỉnh + ranh giới luôn bật, không còn toggle riêng. */
  culture: boolean;
  /** Điểm giao thông (OSM, ODbL) — mặc định TẮT tránh clutter (~1,4k điểm); deep link transport= tự bật. */
  transport: boolean;
}

interface DashboardState {
  layers: LayerVisibility;
  selection: MapSelection;
  sidebarOpen: boolean;
  detailOpen: boolean;
  toggleLayer: (key: keyof LayerVisibility) => void;
  setLayer: (key: keyof LayerVisibility, value: boolean) => void;
  select: (selection: MapSelection) => void;
  clearSelection: () => void;
  setSidebarOpen: (open: boolean) => void;
  setDetailOpen: (open: boolean) => void;
}

export const useDataDashboard = create<DashboardState>()((set) => ({
  layers: { culture: true, transport: false },
  selection: null,
  sidebarOpen: true,
  detailOpen: false,
  toggleLayer: (key) =>
    set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setLayer: (key, value) =>
    set((s) => ({ layers: { ...s.layers, [key]: value } })),
  select: (selection) =>
    set({ selection, detailOpen: selection !== null }),
  clearSelection: () => set({ selection: null, detailOpen: false }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setDetailOpen: (open) => set({ detailOpen: open }),
}));
