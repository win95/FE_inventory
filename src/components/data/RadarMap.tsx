// Bản đồ Radar cho trang /data thống nhất (P1).
//
// MapLibre GL JS qua react-map-gl + deck.gl (MapboxOverlay):
// - GeoJsonLayer: tô tỉnh + ranh giới; /network click trực tiếp vào polygon.
// - ScatterplotLayer: bong bóng tỉnh chỉ còn ở trang tỉnh (RegionDetail).
// - ArcLayer: KHÔNG có (D2: arcs bỏ hẳn, không có dữ liệu OD thật).
// Style nền: OpenFreeMap dark (https://tiles.openfreemap.org/styles/dark
// — free, không key; đã verify JSON style v8 hợp lệ 2026-12-01).
// Chỉ render phía client (dynamic import ssr:false ở trang). CSP đã mở
// https://tiles.openfreemap.org (connect-src + img-src, next.config.ts).

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Map, {
  NavigationControl,
  useControl,
  type MapRef,
} from "react-map-gl/maplibre";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { GeoJsonLayer, IconLayer, ScatterplotLayer } from "@deck.gl/layers";
import type { Layer, PickingInfo } from "@deck.gl/core";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { densityColor, densityCss } from "@/lib/data/radar-scale";
import { maxOf } from "@/lib/utils";
import {
  normalizeProvinceKey,
  provinceCentroid,
  provinceCentroidByName,
} from "@/lib/data/province-centroids";
import type {
  CulturePoint,
  CulturePriorityTier,
  TransportPoint,
  TransportType,
} from "@/lib/data-api";
import { isCultureType, isTransportType, TRANSPORT_TYPES } from "@/lib/data-api";
import type { MapSelection } from "@/lib/data-dashboard-store";
import {
  CULTURE_TYPE_LABEL_KEYS,
  TRANSPORT_TYPE_LABEL_KEYS,
} from "./DataFilters";
import { useLocale } from "../LocaleProvider";
import { formatCompact, formatNumber } from "@/lib/format";

export const RADAR_MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
export const VIETNAM_VIEW = {
  longitude: 106.7,
  latitude: 14.5,
  zoom: 5,
} as const;

export interface ProvinceDatum {
  code: string;
  label: string;
  /** Lượt xem trong cửa sổ (B4) + số địa điểm ngày cuối cửa sổ. */
  views: number;
  places: number;
  sharePct: number | null;
  lng: number;
  lat: number;
}

export interface RadarHover {
  x: number;
  y: number;
  label: string;
  views: number;
  places: number;
  /** Dòng phụ thay cho dòng views/places (slug loại hình văn hóa/giao thông). */
  note?: string;
  noteKind?: "culture" | "transport";
}

/** Màu marker điểm văn hóa — hổ phách, khác thang xanh lá tô tỉnh. */
export const CULTURE_POINT_COLOR: [number, number, number, number] = [
  245, 158, 11, 230,
];

/** Màu highlight selection (tỉnh/điểm đang chọn) — cam, khác hẳn marker văn hóa amber. */
export const SELECTION_COLOR: [number, number, number, number] = [
  249, 115, 22, 255,
];

/** Bán kính marker văn hóa theo priority_tier (large/medium/small) — medium = cỡ cũ 6px. */
export const CULTURE_TIER_RADII: Record<CulturePriorityTier, number> = {
  large: 9,
  medium: 6,
  small: 4,
};

export function cultureRadius(point: CulturePoint): number {
  return CULTURE_TIER_RADII[point.priority_tier ?? "medium"] ?? 6;
}

/** Màu marker giao thông theo loại — khác hẳn amber văn hóa + xanh lá tô tỉnh + cam selection. */
export const TRANSPORT_MARKER_COLORS: Record<TransportType, string> = {
  airport: "#38bdf8",
  port: "#2563eb",
  railway_station: "#a78bfa",
  metro_station: "#f472b6",
  bus_rest: "#94a3b8",
};

/** Kích thước icon giao thông (px) theo priority 5 -> 1 (sân bay to nhất). */
export const TRANSPORT_ICON_SIZES: Record<number, number> = {
  5: 36,
  4: 30,
  3: 26,
  2: 22,
  1: 18,
};

export function transportIconSize(priority: number): number {
  return TRANSPORT_ICON_SIZES[Math.min(5, Math.max(1, Math.round(priority)))] ?? 22;
}

/** Glyph SVG (viewBox 24) từng loại giao thông — vẽ tay theo hình máy bay/mỏ neo/tàu/metro/xe buýt, không emoji. */
export const TRANSPORT_ICON_PATHS: Record<TransportType, string> = {
  airport:
    "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z",
  port: "M12 2a3 3 0 1 0 .001 6.001A3 3 0 0 0 12 2zm7 7h-3v2h2.06A8.06 8.06 0 0 1 13 16.93V7h2V5h-6v2h2v9.93A8.06 8.06 0 0 1 5.94 11H8V9H5a1 1 0 0 0-1 1c0 4.42 3.58 8 8 8s8-3.58 8-8a1 1 0 0 0-1-1z",
  railway_station:
    "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2h3.54l2 2H18v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7l-2-4h6l-2 4h-2zm5.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
  metro_station:
    "M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16h-3v-6h-3v6h-4v-6H7v6H4zm3-9h3V6H7v6zm7 0h3V6h-3v6z",
  bus_rest:
    "M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM18 11H6V6h12v5z",
};

const TRANSPORT_ICON_CELL = 72;

/** Atlas SVG tĩnh same-origin (public/transport-icons.svg, 5 ô 72px theo TRANSPORT_TYPES).
    Không dùng data URI: deck IconLayer fetch atlas, CSP connect-src chặn data:. */
export const TRANSPORT_ICON_ATLAS = "/transport-icons.svg";

export const TRANSPORT_ICON_MAPPING = Object.fromEntries(
  TRANSPORT_TYPES.map((type, i) => [
    type,
    {
      x: i * TRANSPORT_ICON_CELL,
      y: 0,
      width: TRANSPORT_ICON_CELL,
      height: TRANSPORT_ICON_CELL,
      anchorY: TRANSPORT_ICON_CELL / 2,
    },
  ]),
) as Record<
  TransportType,
  { x: number; y: number; width: number; height: number; anchorY: number }
>;

/** Icon giao thông inline cho legend (cùng glyph/màu với marker trên bản đồ). */
export function TransportIconSvg({
  type,
  size,
}: {
  type: TransportType;
  size: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      aria-hidden="true"
      data-transport-icon={type}
      data-icon-size={size}
    >
      <circle
        cx="36"
        cy="36"
        r="32"
        fill={TRANSPORT_MARKER_COLORS[type]}
        stroke="#ffffff"
        strokeWidth="3"
      />
      <path
        transform="translate(9.6,9.6) scale(2.2)"
        fill="#ffffff"
        d={TRANSPORT_ICON_PATHS[type]}
      />
    </svg>
  );
}

/** Feature tỉnh trong GeoJSON tĩnh (vietnam-provinces.json, GADM 4.1, 34 tỉnh 2025). */
interface ProvinceProperties {
  name: string;
  province: string;
}

type ProvinceFeature = Feature<Geometry, ProvinceProperties>;
type ProvinceCollection = FeatureCollection<Geometry, ProvinceProperties>;

function DeckOverlay({ layers }: { layers: Layer[] }) {
  const overlay = useControl<MapboxOverlay>(
    () => new MapboxOverlay({ interleaved: false, layers: [] }),
  );
  useEffect(() => {
    overlay.setProps({ layers });
  }, [overlay, layers]);
  return null;
}

export default function RadarMap({
  provinces,
  showProvinceBubbles,
  culturePoints = [],
  showCulture = false,
  transportPoints = [],
  showTransport = false,
  flyToProvince,
  selection = null,
  onSelectProvince,
  onSelectCulture,
  onSelectTransport,
  labels,
}: {
  provinces: ProvinceDatum[];
  /** Bong bóng tỉnh — /network tắt, trang tỉnh vẫn bật như cũ. */
  showProvinceBubbles: boolean;
  /** Điểm văn hóa (Wikidata, CC0) — chỉ bản ghi API trả về, có tọa độ.
      Tùy chọn: trang tỉnh (RegionDetail) không dùng layer này. */
  culturePoints?: CulturePoint[];
  showCulture?: boolean;
  /** Điểm giao thông (OSM, ODbL) — chỉ bản ghi API trả về, có tọa độ. */
  transportPoints?: TransportPoint[];
  showTransport?: boolean;
  /** Mã tỉnh cần bay tới — đổi giá trị thì map flyTo. */
  flyToProvince: string | null;
  /** Tỉnh/điểm đang chọn — bôi sáng polygon tỉnh hoặc vòng quanh điểm văn hóa. */
  selection?: MapSelection | null;
  onSelectProvince: (province: ProvinceDatum) => void;
  onSelectCulture?: (p: CulturePoint) => void;
  onSelectTransport?: (p: TransportPoint) => void;
  labels: { views: string; places: string };
}) {
  const { locale, t } = useLocale();
  const mapRef = useRef<MapRef>(null);
  const [viewState, setViewState] = useState<{
    longitude: number;
    latitude: number;
    zoom: number;
  }>({ ...VIETNAM_VIEW });
  const [hover, setHover] = useState<RadarHover | null>(null);
  const [mapError, setMapError] = useState(false);
  // Ranh giới tỉnh (GeoJSON tĩnh 131KB) — tải 1 lần, chỉ để tô màu;
  // số liệu vẫn từ API (provinces), không tọa độ thô nào đi qua BE.
  const [provincesGeo, setProvincesGeo] = useState<ProvinceCollection | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/data/vietnam-provinces.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!cancelled && j) setProvincesGeo(j as ProvinceCollection);
      })
      .catch(() => {
        // Không tải được GeoJSON → lớp tô tỉnh tự ẩn, các lớp khác vẫn chạy.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const maxViews = useMemo(
    () => maxOf(provinces.map((p) => p.views), 1),
    [provinces],
  );

  const colorFor = useCallback(
    (views: number): [number, number, number, number] =>
      densityColor(views, maxViews),
    [maxViews],
  );

  const handleBubbleHover = useCallback((info: PickingInfo<ProvinceDatum>) => {
    const obj = info.object;
    if (!obj) {
      setHover(null);
      return;
    }
    setHover({
      x: info.x,
      y: info.y,
      label: obj.label,
      views: obj.views,
      places: obj.places,
    });
  }, []);

  // Tra cứu số liệu tỉnh theo tên (chuẩn hóa) cho lớp tô tỉnh. Dùng Record vì `Map` trong file này là component Map của react-map-gl, không phải Map global.
  const provinceByName = useMemo(() => {
    const m: Record<string, ProvinceDatum> = {};
    for (const p of provinces) m[normalizeProvinceKey(p.label)] = p;
    return m;
  }, [provinces]);

  // Tỉnh đang chọn được bôi sáng ngay trong lớp tô tỉnh (accessor theo feature).
  const isSelectedProvinceFeature = useCallback(
    (f: ProvinceFeature) => {
      if (selection?.kind !== "province") return false;
      const selected = provinces.find((p) => p.code === selection.code);
      const centroid = selected
        ? { lat: selected.lat, lng: selected.lng }
        : (provinceCentroidByName(selection.label) ??
          provinceCentroidByName(selection.code));
      const c = provinceCentroid(f.properties.province);
      return Boolean(centroid && c?.lat === centroid.lat && c.lng === centroid.lng);
    },
    [provinces, selection],
  );

  const handleFillHover = useCallback(
    (info: PickingInfo<ProvinceFeature>) => {
      const f = info.object;
      if (!f) {
        setHover(null);
        return;
      }
      const b = provinceByName[normalizeProvinceKey(f.properties.province)];
      setHover({
        x: info.x,
        y: info.y,
        label: b?.label ?? f.properties.province,
        views: b?.views ?? 0,
        places: b?.places ?? 0,
      });
    },
    [provinceByName],
  );

  // Hover điểm văn hóa: note giữ slug loại hình, tooltip dịch lúc
  // render (t đổi identity mỗi render nên không đưa vào callback này —
  // layer deck sẽ rebuild vô ích mỗi lần pan/zoom).
  const handleCultureHover = useCallback((info: PickingInfo<CulturePoint>) => {
    const p = info.object;
    if (!p) {
      setHover(null);
      return;
    }
    setHover({
      x: info.x,
      y: info.y,
      label: p.name,
      views: 0,
      places: 0,
      note: p.type,
      noteKind: "culture",
    });
  }, []);

  const handleTransportHover = useCallback(
    (info: PickingInfo<TransportPoint>) => {
      const p = info.object;
      if (!p) {
        setHover(null);
        return;
      }
      setHover({
        x: info.x,
        y: info.y,
        label: p.name,
        views: 0,
        places: 0,
        note: p.type,
        noteKind: "transport",
      });
    },
    [],
  );

  const layers = useMemo(() => {
    const out: Layer[] = [];
    if (provincesGeo) {
      out.push(
        new GeoJsonLayer<ProvinceProperties>({
          id: "province-fill",
          data: provincesGeo,
          pickable: true,
          filled: true,
          stroked: true,
          getFillColor: (f) => {
            if (isSelectedProvinceFeature(f)) {
              return [SELECTION_COLOR[0], SELECTION_COLOR[1], SELECTION_COLOR[2], 150];
            }
            const b =
              provinceByName[normalizeProvinceKey(f.properties.province)];
            // Tỉnh chưa có số liệu: tô mờ để đọc là "trống", không lẫn
            // với tỉnh ít lượt (thang log bắt đầu từ 1).
            if (!b || b.views <= 0) return [24, 64, 40, 70];
            return colorFor(b.views);
          },
          getLineColor: (f) =>
            isSelectedProvinceFeature(f) ? SELECTION_COLOR : [255, 255, 255, 40],
          getLineWidth: (f) => (isSelectedProvinceFeature(f) ? 3 : 1),
          lineWidthUnits: "pixels",
          updateTriggers: {
            getFillColor: [selection],
            getLineColor: [selection],
            getLineWidth: [selection],
          },
          onHover: handleFillHover,
          onClick: (info) => {
            const f = info.object;
            if (!f) return;
            const province = f.properties.province;
            const b = provinceByName[normalizeProvinceKey(province)];
            if (b) {
              onSelectProvince(b);
              return;
            }
            const c = provinceCentroid(province);
            if (c) {
              onSelectProvince({
                code: province,
                label: province,
                views: 0,
                places: 0,
                sharePct: 0,
                lng: c.lng,
                lat: c.lat,
              });
            }
          },
        }),
      );
    }
    if (showProvinceBubbles && provinces.length > 0) {
      out.push(
        new ScatterplotLayer<ProvinceDatum>({
          id: "province-bubbles",
          data: provinces,
          pickable: true,
          stroked: true,
          filled: true,
          radiusMinPixels: 8,
          radiusMaxPixels: 64,
          lineWidthMinPixels: 1,
          getPosition: (d) => [d.lng, d.lat],
          getRadius: (d) => Math.sqrt(d.views) * 30,
          getFillColor: (d) => colorFor(d.views),
          getLineColor: [255, 255, 255, 220],
          onHover: handleBubbleHover,
          onClick: (info) => {
            if (info.object) onSelectProvince(info.object);
          },
        }),
      );
    }
    if (showCulture && culturePoints.length > 0) {
      out.push(
        new ScatterplotLayer<CulturePoint>({
          id: "culture-points",
          data: culturePoints,
          pickable: true,
          stroked: true,
          filled: true,
          // Chấm theo pixel + priority_tier (large 9 / medium 6 / small 4):
          // dữ liệu cộng đồng, cần thấy ở mọi mức zoom.
          radiusUnits: "pixels",
          getRadius: (d) => cultureRadius(d),
          getPosition: (d) => [d.lng, d.lat],
          getFillColor: CULTURE_POINT_COLOR,
          getLineColor: [255, 255, 255, 220],
          lineWidthMinPixels: 1,
          onHover: handleCultureHover,
          onClick: (info) => {
            if (info.object && onSelectCulture) onSelectCulture(info.object);
          },
        }),
      );
    }
    if (showTransport && transportPoints.length > 0) {
      out.push(
        new IconLayer<TransportPoint>({
          id: "transport-points",
          data: transportPoints,
          pickable: true,
          iconAtlas: TRANSPORT_ICON_ATLAS,
          iconMapping: TRANSPORT_ICON_MAPPING,
          getIcon: (d) => d.type,
          sizeUnits: "pixels",
          getSize: (d) => transportIconSize(d.priority),
          getPosition: (d) => [d.lng, d.lat],
          onHover: handleTransportHover,
          onClick: (info) => {
            if (info.object && onSelectTransport)
              onSelectTransport(info.object);
          },
        }),
      );
    }
    // Vòng cam quanh điểm đang chọn — vẽ trên cùng, co giãn theo cỡ marker.
    if (selection?.kind === "culture") {
      out.push(
        new ScatterplotLayer<CulturePoint>({
          id: "selection-ring-culture",
          data: [selection.point],
          pickable: false,
          stroked: true,
          filled: false,
          radiusUnits: "pixels",
          getRadius: (d) => cultureRadius(d) + 5,
          lineWidthMinPixels: 2,
          getPosition: (d) => [d.lng, d.lat],
          getLineColor: SELECTION_COLOR,
        }),
      );
    }
    if (selection?.kind === "transport") {
      out.push(
        new ScatterplotLayer<TransportPoint>({
          id: "selection-ring-transport",
          data: [selection.point],
          pickable: false,
          stroked: true,
          filled: false,
          radiusUnits: "pixels",
          getRadius: (d) => transportIconSize(d.priority) / 2 + 4,
          lineWidthMinPixels: 2,
          getPosition: (d) => [d.lng, d.lat],
          getLineColor: SELECTION_COLOR,
        }),
      );
    }
    return out;
  }, [
    provinces,
    showProvinceBubbles,
    provincesGeo,
    isSelectedProvinceFeature,
    provinceByName,
    culturePoints,
    showCulture,
    transportPoints,
    showTransport,
    selection,
    colorFor,
    handleBubbleHover,
    handleFillHover,
    handleCultureHover,
    handleTransportHover,
    onSelectProvince,
    onSelectCulture,
    onSelectTransport,
  ]);

  useEffect(() => {
    if (!flyToProvince || !mapRef.current) return;
    // flyToProvince là mã số ("100079") hay tên ("Dak Lak") đều bay được.
    const province = provinces.find((x) => x.code === flyToProvince);
    const centroid = province
      ? { lng: province.lng, lat: province.lat }
      : provinceCentroidByName(flyToProvince);
    if (!centroid) return;
    mapRef.current.flyTo({
      center: [centroid.lng, centroid.lat],
      zoom: 7,
      duration: 1200,
    });
    // provinces chỉ đọc lúc flyToProvince đổi — không đưa vào deps (tránh bay lại khi B4 refetch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyToProvince]);

  const resetView = useCallback(() => {
    setViewState({ ...VIETNAM_VIEW });
    mapRef.current?.flyTo({
      center: [VIETNAM_VIEW.longitude, VIETNAM_VIEW.latitude],
      zoom: VIETNAM_VIEW.zoom,
      duration: 800,
    });
  }, []);

  return (
    <div className="absolute inset-0">
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        mapStyle={RADAR_MAP_STYLE}
        {...viewState}
        onMove={(e) => setViewState(e.viewState)}
        onError={() => setMapError(true)}
        style={{ width: "100%", height: "100%" }}
      >
        <DeckOverlay layers={layers} />
        <NavigationControl position="bottom-right" showCompass={false} />
      </Map>
      <button
        type="button"
        onClick={resetView}
        className="absolute bottom-32 right-2 rounded-md border border-neutral-700 bg-[#141414]/90 px-2 py-1 text-xs font-medium text-neutral-200 shadow hover:bg-neutral-800"
        aria-label={t("data.radar.resetView")}
      >
        {t("data.radar.resetView")}
      </button>
      {/* Chú giải mật độ trong bản đồ (kiểu Radar) — dời từ sidebar vào
          góc trái dưới để khỏi trùng lặp. Hiện cả khi nền bản đồ lỗi
          (lớp dữ liệu vẫn vẽ được trên nền đen). */}
      <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-md border border-[#222222] bg-[#141414]/90 px-2.5 py-2">
        <p className="font-mono text-[10px] uppercase tracking-wider text-neutral-500">
          {t("data.radar.legend")} — {t("data.radar.legendDensity")}
        </p>
        <div
          className="mt-1.5 h-2 w-40 rounded-full"
          style={{
            background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1]
              .map(
                (s) =>
                  `${densityCss(Math.max(1, Math.round(maxViews * s)), Math.max(maxViews, 2))} ${s * 100}%`,
              )
              .join(", ")})`,
          }}
          aria-hidden="true"
        />
        <div className="mt-1 flex w-40 justify-between font-mono text-[10px] text-neutral-500">
          <span>0</span>
          <span>{formatCompact(maxViews, locale)}</span>
        </div>
        {showCulture ? (
          <p className="mt-2 flex items-center gap-1.5 text-[10px] text-neutral-400">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                background: `rgba(${CULTURE_POINT_COLOR[0]}, ${CULTURE_POINT_COLOR[1]}, ${CULTURE_POINT_COLOR[2]}, 1)`,
              }}
              aria-hidden="true"
            />
            {t("data.radar.layerCulture")} · Wikidata, CC0
          </p>
        ) : null}
        {showTransport ? (
          <div className="mt-2" data-testid="transport-legend">
            <p className="text-[10px] text-neutral-400">
              {t("data.radar.layerTransport")} ·{" "}
              {t("data.transportAttribution")}
            </p>
            <ul className="mt-1 space-y-0.5">
              {TRANSPORT_TYPES.map((type, i) => (
                <li
                  key={type}
                  className="flex items-center gap-1.5 text-[10px] text-neutral-400"
                  data-transport-type={type}
                >
                  <TransportIconSvg
                    type={type}
                    size={transportIconSize(5 - i)}
                  />
                  {t(TRANSPORT_TYPE_LABEL_KEYS[type])}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {mapError ? (
        <p className={`absolute left-2 max-w-sm rounded-md bg-[#141414]/90 px-2 py-1 text-xs text-amber-300 ${showTransport ? "bottom-[248px]" : "bottom-24"}`}>
          {t("data.radar.mapError")}
        </p>
      ) : null}
      {hover ? (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-neutral-700 bg-[#141414] px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(hover.x + 12, 320),
            top: Math.max(hover.y - 12, 8),
          }}
        >
          <p className="font-semibold text-neutral-100">{hover.label}</p>
          {hover.note ? (
            <p className="text-neutral-400">
              {hover.noteKind === "transport" && isTransportType(hover.note)
                ? t(TRANSPORT_TYPE_LABEL_KEYS[hover.note])
                : isCultureType(hover.note)
                  ? t(CULTURE_TYPE_LABEL_KEYS[hover.note])
                  : hover.note}
            </p>
          ) : (
            <p className="text-neutral-400">
              {formatNumber(hover.views, locale)} {labels.views} ·{" "}
              {formatNumber(hover.places, locale)} {labels.places}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
