// Bản đồ nhiệt (FE 59): MapLibre GL + deck.gl — lớp H3HexagonLayer
// cho ô H3 (lead/account) và ScatterplotLayer bong bóng theo tỉnh
// (guest, vị trí từ bảng centroid gần đúng — xem lib/data/province-centroids).
// Chỉ render phía client (dynamic import ssr:false ở trang). Basemap là
// style demo công khai của MapLibre (demotiles.maplibre.org, không key);
// nếu style không tải được, lớp deck vẫn vẽ trên nền trống + bảng dữ
// liệu bên dưới trang vẫn đầy đủ (FE 61). Không tọa độ thô nào được
// trả/xuất: ô H3 vẽ từ index (h3-js/deck tự đổi sang polygon), bong
// bóng tỉnh dùng centroid gần đúng đã công bố.

"use client";

import { useEffect, useRef, useState } from "react";
import type { HexCell } from "@/lib/data-api";
import { provinceCentroid } from "@/lib/data/province-centroids";
import { useLocale } from "../LocaleProvider";
import { formatNumber } from "@/lib/format";

export interface HeatmapHover {
  x: number;
  y: number;
  label: string;
  connections: number;
  venues: number;
}

interface BubbleDatum {
  label: string;
  province: string;
  connections: number;
  venues: number;
  lng: number;
  lat: number;
}

interface HexDatum {
  h3: string;
  province: string;
  connections: number;
  venues: number;
}

const VIETNAM_CENTER: [number, number] = [106.7, 14.5];

/** Xanh lá đậm dần theo lượt tiếp cận (log scale). */
function colorFor(connections: number, max: number): [number, number, number, number] {
  const t =
    max > 0 ? Math.log10(connections + 1) / Math.log10(max + 1) : 0;
  const from: [number, number, number] = [220, 252, 231];
  const to: [number, number, number] = [21, 101, 52];
  return [
    Math.round(from[0] + (to[0] - from[0]) * t),
    Math.round(from[1] + (to[1] - from[1]) * t),
    Math.round(from[2] + (to[2] - from[2]) * t),
    200,
  ];
}

export default function HeatmapMap({
  cells,
  res,
  flyTo,
  labels,
}: {
  cells: HexCell[];
  res: "province" | 7 | 8;
  /** Tỉnh cần bay tới (mã tỉnh) — đổi giá trị thì map flyTo. */
  flyTo: string | null;
  /** Nhãn hiển thị cho tooltip (lấy từ API, không hardcode). */
  labels: { connections: string; venues: string };
}) {
  const { locale } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);
  const overlayRef = useRef<unknown>(null);
  const [hover, setHover] = useState<HeatmapHover | null>(null);
  const hoverRef = useRef(setHover);
  const [mapError, setMapError] = useState(false);

  // Khởi tạo map 1 lần.
  useEffect(() => {
    let cancelled = false;
    let map: import("maplibre-gl").Map | null = null;
    let overlay: import("@deck.gl/mapbox").MapboxOverlay | null = null;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      const { MapboxOverlay } = await import("@deck.gl/mapbox");
      if (cancelled || !containerRef.current) return;
      map = new maplibregl.Map({
        container: containerRef.current,
        style: "https://demotiles.maplibre.org/style.json",
        center: VIETNAM_CENTER,
        zoom: 5,
        attributionControl: false,
      });
      map.on("error", () => setMapError(true));
      overlay = new MapboxOverlay({ interleaved: true, layers: [] });
      map.addControl(overlay);
      mapRef.current = map;
      overlayRef.current = overlay;
    })();
    return () => {
      cancelled = true;
      const m = map;
      const o = overlay;
      if (o && m) m.removeControl(o);
      if (m) m.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // Cập nhật lớp khi dữ liệu đổi.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!overlayRef.current) return;
      const { ScatterplotLayer } = await import("@deck.gl/layers");
      const { H3HexagonLayer } = await import("@deck.gl/geo-layers");
      if (cancelled) return;
      const overlay = overlayRef.current as import("@deck.gl/mapbox").MapboxOverlay;
      const max = Math.max(...cells.map((c) => c.connections), 1);
      const hover = (info: {
        x: number;
        y: number;
        object?: unknown;
      }) => {
        const obj = info.object as
          | (BubbleDatum & { label: string })
          | (HexDatum & { label?: string })
          | null
          | undefined;
        if (!obj) {
          hoverRef.current(null);
          return;
        }
        hoverRef.current({
          x: info.x,
          y: info.y,
          label:
            "label" in obj && obj.label
              ? obj.label
              : (obj as HexDatum).province,
          connections: obj.connections,
          venues: obj.venues,
        });
      };
      if (res === "province") {
        const bubbles: BubbleDatum[] = cells
          .filter((c) => "province" in c)
          .map((c) => {
            const centroid = provinceCentroid(c.province);
            return {
              label: "label" in c ? c.label : c.province,
              province: c.province,
              connections: c.connections,
              venues: c.venues,
              lng: centroid?.lng ?? VIETNAM_CENTER[0],
              lat: centroid?.lat ?? VIETNAM_CENTER[1],
            };
          })
          .filter((b) => provinceCentroid(b.province) !== null);
        overlay.setProps({
          layers: [
            new ScatterplotLayer<BubbleDatum>({
              id: "province-bubbles",
              data: bubbles,
              pickable: true,
              stroked: true,
              filled: true,
              radiusMinPixels: 8,
              radiusMaxPixels: 64,
              lineWidthMinPixels: 1,
              getPosition: (d) => [d.lng, d.lat],
              getRadius: (d) => Math.sqrt(d.connections) * 30,
              getFillColor: (d) => colorFor(d.connections, max),
              getLineColor: [255, 255, 255, 220],
              onHover: hover,
            }),
          ],
        });
      } else {
        const hexes: HexDatum[] = cells.filter((c): c is HexDatum => "h3" in c);
        overlay.setProps({
          layers: [
            new H3HexagonLayer<HexDatum>({
              id: "h3-cells",
              data: hexes,
              pickable: true,
              wireframe: false,
              filled: true,
              extruded: false,
              elevationScale: 0,
              getHexagon: (d) => d.h3,
              getFillColor: (d) => colorFor(d.connections, max),
              getLineColor: [255, 255, 255, 220],
              lineWidthMinPixels: 1,
              onHover: hover,
            }),
          ],
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cells, res]);

  // Bay tới tỉnh được chọn.
  useEffect(() => {
    if (!flyTo || !mapRef.current) return;
    const centroid = provinceCentroid(flyTo);
    if (!centroid) return;
    const map = mapRef.current as import("maplibre-gl").Map;
    map.flyTo({ center: [centroid.lng, centroid.lat], zoom: 7, duration: 1200 });
  }, [flyTo]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        role="img"
        aria-label="Bản đồ nhiệt mật độ lượt tiếp cận"
        className="h-[480px] w-full overflow-hidden rounded-2xl border border-gray-200 bg-gray-100"
      />
      {mapError ? (
        <p className="mt-2 text-xs text-amber-700">
          Không tải được nền bản đồ — lớp dữ liệu vẫn hiển thị; xem bảng dữ liệu bên dưới.
        </p>
      ) : null}
      {hover ? (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(hover.x + 12, 320),
            top: Math.max(hover.y - 12, 8),
          }}
        >
          <p className="font-semibold text-gray-900">{hover.label}</p>
          <p className="text-gray-600">
            {formatNumber(hover.connections, locale)} {labels.connections} ·{" "}
            {formatNumber(hover.venues, locale)} {labels.venues}
          </p>
        </div>
      ) : null}
    </div>
  );
}
