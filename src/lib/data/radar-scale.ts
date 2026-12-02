// Màu mật độ cho bản đồ Radar — xanh lá mờ → sáng dần theo lượt tiếp
// cận (log scale, d3), đọc được trên nền tối. Dùng chung cho lớp deck.gl
// (RadarMap) và chú giải (RadarSidebar) để 2 chỗ không lệch nhau.

import { scaleSequentialLog } from "d3-scale";

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/** Nội suy RGBA theo t ∈ [0,1]: xanh đậm mờ → xanh lá sáng. */
export function interpolateDensity(
  t: number,
): [number, number, number, number] {
  const lo: [number, number, number] = [24, 64, 40];
  const hi: [number, number, number] = [74, 222, 128];
  return [lerp(lo[0], hi[0], t), lerp(lo[1], hi[1], t), lerp(lo[2], hi[2], t), 210];
}

/** Màu RGBA cho một giá trị connections (max = giá trị lớn nhất đang hiện). */
export function densityColor(
  connections: number,
  max: number,
): [number, number, number, number] {
  const scale = scaleSequentialLog(interpolateDensity).domain([
    1,
    Math.max(max, 2),
  ]);
  return scale(Math.max(connections, 1));
}

/** CSS rgba() cho cùng màu (dùng trong chú giải HTML). */
export function densityCss(
  connections: number,
  max: number,
): string {
  const [r, g, b, a] = densityColor(connections, max);
  return `rgba(${r},${g},${b},${a / 255})`;
}
