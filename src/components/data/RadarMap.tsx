// Bản đồ Radar cho trang /data thống nhất (P1).
//
// MapLibre GL JS qua react-map-gl + deck.gl (MapboxOverlay):
// - ScatterplotLayer: bong bóng tỉnh (34), size theo views (sqrt),
//   màu theo mật độ (d3 scaleSequentialLog, xanh lá sáng dần trên nền tối).
// - H3HexagonLayer: ô H3 cấp 7/8 (hình học suy từ index h3 — không tọa
//   độ thô nào được trả).
// - HeatmapLayer: mật độ từ centroid ô H3 / tỉnh, weight = views.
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
import { GeoJsonLayer, ScatterplotLayer } from "@deck.gl/layers";
import { H3HexagonLayer } from "@deck.gl/geo-layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import type { Layer, PickingInfo } from "@deck.gl/core";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { cellToLatLng } from "h3-js";
import { densityColor, densityCss } from "@/lib/data/radar-scale";
import { maxOf } from "@/lib/utils";
import { provinceCentroid } from "@/lib/data/province-centroids";
import type { CulturePoint } from "@/lib/data-api";
import { isCultureType } from "@/lib/data-api";
import { CULTURE_TYPE_LABEL_KEYS } from "./DataFilters";
import { useLocale } from "../LocaleProvider";
import { formatCompact, formatNumber } from "@/lib/format";

export const RADAR_MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
export const VIETNAM_VIEW = {
  longitude: 106.7,
  latitude: 14.5,
  zoom: 5,
} as const;

export interface BubbleDatum {
  code: string;
  label: string;
  /** Lượt xem trong cửa sổ (B4) + số địa điểm ngày cuối cửa sổ. */
  views: number;
  places: number;
  sharePct: number | null;
  lng: number;
  lat: number;
}

export interface HexDatum {
  h3: string;
  province: string;
  connections: number;
  venues: number;
}

interface HeatPoint {
  lng: number;
  lat: number;
  weight: number;
}

export interface RadarHover {
  x: number;
  y: number;
  label: string;
  views: number;
  places: number;
  /** Dòng phụ thay cho dòng views/places (vd loại hình điểm văn hóa). */
  note?: string;
}

/** Màu marker điểm văn hóa — hổ phách, khác thang xanh lá của bong bóng
    tỉnh để không lẫn. */
export const CULTURE_POINT_COLOR: [number, number, number, number] = [
  245, 158, 11, 230,
];

/** Feature tỉnh trong GeoJSON tĩnh (public/data/vietnam-provinces.json,
    GADM 4.1 gọn qua mapshaper, 63 hình cũ gộp về 34 tỉnh chuẩn 2025). */
interface ProvinceProperties {
  name: string;
  province: string;
}

type ProvinceFeature = Feature<Geometry, ProvinceProperties>;
type ProvinceCollection = FeatureCollection<Geometry, ProvinceProperties>;

/** So khớp tên tỉnh không phân biệt dấu/cách (key breakdown "Ho Chi Minh"
    với tên GADM "HồChíMinh" đều về "hochiminh"). */
function normProvinceName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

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
  bubbles,
  hexes,
  hexMode,
  showNodes,
  showFill,
  showHexes,
  showHeatmap,
  culturePoints = [],
  showCulture = false,
  flyToProvince,
  onSelectProvince,
  onSelectHex,
  onSelectCulture,
  labels,
}: {
  bubbles: BubbleDatum[];
  hexes: HexDatum[];
  hexMode: "province" | 7 | 8;
  showNodes: boolean;
  /** Tô màu từng tỉnh theo lượt tiếp cận (lớp choropleth). */
  showFill: boolean;
  showHexes: boolean;
  showHeatmap: boolean;
  /** Điểm văn hóa (Wikidata, CC0) — chỉ bản ghi API trả về, có tọa độ.
      Tùy chọn: trang tỉnh (RegionDetail) không dùng layer này. */
  culturePoints?: CulturePoint[];
  showCulture?: boolean;
  /** Mã tỉnh cần bay tới — đổi giá trị thì map flyTo. */
  flyToProvince: string | null;
  onSelectProvince: (b: BubbleDatum) => void;
  onSelectHex: (h: HexDatum) => void;
  onSelectCulture?: (p: CulturePoint) => void;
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
  // số liệu vẫn từ API (bubbles), không tọa độ thô nào đi qua BE.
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
    () => maxOf([...bubbles.map((b) => b.views), ...hexes.map((h) => h.connections)], 1),
    [bubbles, hexes],
  );

  const colorFor = useCallback(
    (views: number): [number, number, number, number] =>
      densityColor(views, maxViews),
    [maxViews],
  );

  const handleHover = useCallback(
    (info: PickingInfo<BubbleDatum | HexDatum>) => {
      const obj = info.object;
      if (!obj) {
        setHover(null);
        return;
      }
      setHover({
        x: info.x,
        y: info.y,
        label: "label" in obj ? obj.label : obj.province,
        // Bong bóng tỉnh: views/places; ô H3 (BE hiện trả rỗng):
        // connections/venues cũ mang cùng ý nghĩa lượt/địa điểm.
        views: "views" in obj ? obj.views : obj.connections,
        places: "places" in obj ? obj.places : obj.venues,
      });
    },
    [],
  );

  // Tra cứu bubble theo tên tỉnh (chuẩn hóa) — lớp tô tỉnh chỉ vẽ màu,
  // số liệu lấy từ bubbles đã tải qua API. Dùng Record vì `Map` trong
  // file này là component Map của react-map-gl, không phải Map global.
  const provinceByName = useMemo(() => {
    const m: Record<string, BubbleDatum> = {};
    for (const b of bubbles) m[normProvinceName(b.code)] = b;
    return m;
  }, [bubbles]);

  const handleFillHover = useCallback(
    (info: PickingInfo<ProvinceFeature>) => {
      const f = info.object;
      if (!f) {
        setHover(null);
        return;
      }
      const b = provinceByName[normProvinceName(f.properties.province)];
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
    });
  }, []);

  const layers = useMemo(() => {
    const out: Layer[] = [];
    if (showFill && provincesGeo) {
      out.push(
        new GeoJsonLayer<ProvinceProperties>({
          id: "province-fill",
          data: provincesGeo,
          pickable: true,
          filled: true,
          stroked: true,
          getFillColor: (f) => {
            const b =
              provinceByName[normProvinceName(f.properties.province)];
            // Tỉnh chưa có số liệu: tô mờ để đọc là "trống", không lẫn
            // với tỉnh ít lượt (thang log bắt đầu từ 1).
            if (!b || b.views <= 0) return [24, 64, 40, 70];
            return colorFor(b.views);
          },
          getLineColor: [255, 255, 255, 40],
          lineWidthMinPixels: 1,
          onHover: handleFillHover,
          onClick: (info) => {
            const f = info.object;
            if (!f) return;
            const province = f.properties.province;
            const b = provinceByName[normProvinceName(province)];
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
    if (showNodes && bubbles.length > 0) {
      out.push(
        new ScatterplotLayer<BubbleDatum>({
          id: "province-nodes",
          data: bubbles,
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
          onHover: handleHover,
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
          // Chấm cố định theo pixel (không theo views như bong bóng tỉnh):
          // dữ liệu cộng đồng, số lượng ít, cần thấy ở mọi mức zoom.
          radiusUnits: "pixels",
          getRadius: 6,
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
    if (showHexes && hexMode !== "province" && hexes.length > 0) {
      out.push(
        new H3HexagonLayer<HexDatum>({
          id: "h3-cells",
          data: hexes,
          pickable: true,
          wireframe: false,
          filled: true,
          extruded: false,
          elevationScale: 0,
          getHexagon: (d) => d.h3,
          getFillColor: (d) => colorFor(d.connections),
          getLineColor: [255, 255, 255, 160],
          lineWidthMinPixels: 1,
          onHover: handleHover,
          onClick: (info) => {
            if (info.object) onSelectHex(info.object);
          },
        }),
      );
    }
    if (showHeatmap) {
      const points: HeatPoint[] =
        hexMode !== "province" && hexes.length > 0
          ? hexes.map((h) => {
              const [lat, lng] = cellToLatLng(h.h3);
              return { lng, lat, weight: h.connections };
            })
          : bubbles.map((b) => ({
              lng: b.lng,
              lat: b.lat,
              weight: b.views,
            }));
      if (points.length > 0) {
        out.push(
          new HeatmapLayer<HeatPoint>({
            id: "density",
            data: points,
            pickable: false,
            getPosition: (d) => [d.lng, d.lat],
            getWeight: (d) => d.weight,
            radiusPixels: 60,
            intensity: 1,
            threshold: 0.05,
            colorRange: [
              [13, 13, 13, 0],
              [24, 64, 40, 140],
              [34, 160, 90, 180],
              [74, 222, 128, 230],
            ],
          }),
        );
      }
    }
    return out;
  }, [
    bubbles,
    hexes,
    hexMode,
    showNodes,
    showFill,
    provincesGeo,
    provinceByName,
    showHexes,
    showHeatmap,
    culturePoints,
    showCulture,
    colorFor,
    handleHover,
    handleFillHover,
    handleCultureHover,
    onSelectProvince,
    onSelectHex,
    onSelectCulture,
  ]);

  useEffect(() => {
    if (!flyToProvince || !mapRef.current) return;
    const centroid = provinceCentroid(flyToProvince);
    if (!centroid) return;
    mapRef.current.flyTo({
      center: [centroid.lng, centroid.lat],
      zoom: 7,
      duration: 1200,
    });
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
      </div>
      {mapError ? (
        <p className="absolute bottom-24 left-2 max-w-sm rounded-md bg-[#141414]/90 px-2 py-1 text-xs text-amber-300">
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
              {isCultureType(hover.note)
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
