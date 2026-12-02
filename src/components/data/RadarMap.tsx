// Bản đồ Radar cho trang /data thống nhất (P1).
//
// MapLibre GL JS qua react-map-gl + deck.gl (MapboxOverlay):
// - ScatterplotLayer: bong bóng tỉnh (34), size theo connections (sqrt),
//   màu theo mật độ (d3 scaleSequentialLog, xanh lá sáng dần trên nền tối).
// - H3HexagonLayer: ô H3 cấp 7/8 (hình học suy từ index h3 — không tọa
//   độ thô nào được trả).
// - HeatmapLayer: mật độ từ centroid ô H3 / tỉnh, weight = connections.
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
import { ScatterplotLayer } from "@deck.gl/layers";
import { H3HexagonLayer } from "@deck.gl/geo-layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import type { Layer, PickingInfo } from "@deck.gl/core";
import { cellToLatLng } from "h3-js";
import { densityColor } from "@/lib/data/radar-scale";
import { maxOf } from "@/lib/utils";
import { provinceCentroid } from "@/lib/data/province-centroids";
import { useLocale } from "../LocaleProvider";
import { formatNumber } from "@/lib/format";

export const RADAR_MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
export const VIETNAM_VIEW = {
  longitude: 106.7,
  latitude: 14.5,
  zoom: 5,
} as const;

export interface BubbleDatum {
  code: string;
  label: string;
  connections: number;
  venues: number;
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
  connections: number;
  venues: number;
}

function DeckOverlay({ layers }: { layers: Layer[] }) {
  const overlay = useControl<MapboxOverlay>(
    () => new MapboxOverlay({ interleaved: true, layers: [] }),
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
  showHexes,
  showHeatmap,
  flyToProvince,
  onSelectProvince,
  onSelectHex,
  labels,
}: {
  bubbles: BubbleDatum[];
  hexes: HexDatum[];
  hexMode: "province" | 7 | 8;
  showNodes: boolean;
  showHexes: boolean;
  showHeatmap: boolean;
  /** Mã tỉnh cần bay tới — đổi giá trị thì map flyTo. */
  flyToProvince: string | null;
  onSelectProvince: (b: BubbleDatum) => void;
  onSelectHex: (h: HexDatum) => void;
  labels: { connections: string; venues: string };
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

  const maxConnections = useMemo(
    () => maxOf([...bubbles.map((b) => b.connections), ...hexes.map((h) => h.connections)], 1),
    [bubbles, hexes],
  );

  const colorFor = useCallback(
    (connections: number): [number, number, number, number] =>
      densityColor(connections, maxConnections),
    [maxConnections],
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
        connections: obj.connections,
        venues: obj.venues,
      });
    },
    [],
  );

  const layers = useMemo(() => {
    const out: Layer[] = [];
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
          getRadius: (d) => Math.sqrt(d.connections) * 30,
          getFillColor: (d) => colorFor(d.connections),
          getLineColor: [255, 255, 255, 220],
          onHover: handleHover,
          onClick: (info) => {
            if (info.object) onSelectProvince(info.object);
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
              weight: b.connections,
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
    showHexes,
    showHeatmap,
    colorFor,
    handleHover,
    onSelectProvince,
    onSelectHex,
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
        className="absolute bottom-32 right-2 rounded-md border border-neutral-700 bg-neutral-900/90 px-2 py-1 text-xs font-medium text-neutral-200 shadow hover:bg-neutral-800"
        aria-label={t("data.radar.resetView")}
      >
        {t("data.radar.resetView")}
      </button>
      {mapError ? (
        <p className="absolute bottom-2 left-2 max-w-sm rounded-md bg-neutral-900/90 px-2 py-1 text-xs text-amber-300">
          {t("data.radar.mapError")}
        </p>
      ) : null}
      {hover ? (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(hover.x + 12, 320),
            top: Math.max(hover.y - 12, 8),
          }}
        >
          <p className="font-semibold text-neutral-100">{hover.label}</p>
          <p className="text-neutral-400">
            {formatNumber(hover.connections, locale)} {labels.connections} ·{" "}
            {formatNumber(hover.venues, locale)} {labels.venues}
          </p>
        </div>
      ) : null}
    </div>
  );
}
