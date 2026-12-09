// Store Zustand cho trang /data thống nhất (Radar).
//
// CHỈ trạng thái giao diện: lớp bản đồ, lựa chọn node, sidebar, panel chi
// tiết. Trạng thái chia sẻ qua URL vẫn ở URL (view, days, region,
// venue_type, province, explorer metric/by/chart, heatmap res) theo mẫu
// cũ (DataFilters + router.replace) để share link được. Dữ liệu API
// (snapshot/timeseries/breakdown/hexes/meta) ở state của DataDashboard,
// không đưa vào store — tránh lưu response lớn vào global state.

import { create } from "zustand";
import type { CulturePoint } from "@/lib/data-api";

export type DashboardView = "overview" | "explorer" | "heatmap";

export const DASHBOARD_VIEWS: DashboardView[] = [
  "overview",
  "explorer",
  "heatmap",
];

export function parseDashboardView(raw: string | null): DashboardView {
  if (raw === "explorer" || raw === "heatmap") return raw;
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

export interface HexSelection {
  kind: "hex";
  h3: string;
  province: string;
  connections: number;
  venues: number;
  /** Độ phân giải H3 lúc chọn (res 7 cần lead+, res 8 cần account) —
      để DataDashboard ẩn selection khi tier hiện tại không được phép
      (xem §8.1 mục 4: store tồn tại qua logout, số liệu tier cao không
      được ló cho tier thấp). */
  res: 7 | 8;
}

/** Điểm văn hóa (Wikidata, CC0) — mở cho mọi tầng nên không gating
    theo tier như ô H3. */
export interface CultureSelection {
  kind: "culture";
  point: CulturePoint;
}

export type MapSelection =
  | ProvinceSelection
  | HexSelection
  | CultureSelection
  | null;

export interface LayerVisibility {
  nodes: boolean;
  hexes: boolean;
  heatmap: boolean;
  /** Tô màu từng tỉnh theo lượt tiếp cận (choropleth, GeoJSON tĩnh). */
  fill: boolean;
  /** Điểm văn hóa (Wikidata, CC0) — marker riêng, không dùng bong bóng
      tỉnh (dữ liệu cộng đồng, tọa độ từng điểm). */
  culture: boolean;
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
  layers: { nodes: true, hexes: true, heatmap: false, fill: true, culture: true },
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
