// Biểu đồ SVG cho trang Data (R2-2, FE 55–61) — không thêm thư viện
// chart: line/bar/donut vẽ bằng SVG thuần, bảng dữ liệu thay thế đi
// kèm mỗi biểu đồ (FE 61, WCAG 2.2 AA: table có caption + th scope).
// Màu theo accent sẵn có của site (green-600 #16a34a làm chủ đạo).

"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { useLocale } from "../LocaleProvider";
import { formatCompact, formatNumber } from "@/lib/format";
import { maxOf, minOf } from "@/lib/utils";

export const CHART_PALETTE = [
  "#16a34a",
  "#2563eb",
  "#d97706",
  "#0d9488",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
  "#65a30d",
];

/** Bảng dữ liệu thay thế cho biểu đồ (FE 61): caption + th scope. */

export function DataTable({
  caption,
  columns,
  rows,
  dark,
  onRowClick,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
  dark?: boolean;
  /** Hàng bấm được (Explorer by=province): ô đầu thành nút chọn tỉnh. */
  onRowClick?: (rowIndex: number) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption
          className={`py-2 text-left font-medium ${dark ? "text-neutral-300" : "text-gray-700"}`}
        >
          {caption}
        </caption>
        <thead>
          <tr className={`border-b ${dark ? "border-neutral-800" : "border-gray-200"}`}>
            {columns.map((col, i) => (
              <th
                key={col}
                scope="col"
                className={`px-2 py-2 ${dark ? "text-neutral-400" : "text-gray-600"} ${i === 0 ? "text-left" : "text-right"}`}
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr
              key={r}
              className={`border-b ${dark ? "border-neutral-900 text-neutral-200" : "border-gray-100"}`}
            >
              {row.map((cell, c) =>
                c === 0 ? (
                  <th key={c} scope="row" className="px-2 py-1.5 text-left font-normal">
                    {onRowClick ? (
                      <button
                        type="button"
                        onClick={() => onRowClick(r)}
                        className="text-left font-medium text-green-400 underline-offset-2 hover:underline"
                      >
                        {cell}
                      </button>
                    ) : (
                      cell
                    )}
                  </th>
                ) : (
                  <td key={c} className="px-2 py-1.5 text-right tabular-nums">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Khung chung: tiêu đề + biểu đồ + nút hiện/ẩn bảng dữ liệu. */
export function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  table: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useLocale();
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {subtitle ? <p className="mt-1 text-sm text-gray-600">{subtitle}</p> : null}
      <div className="mt-4">{children}</div>
      <button
        type="button"
        onClick={() => setShowTable((v) => !v)}
        aria-expanded={showTable}
        className="mt-4 text-sm font-medium text-green-700 underline underline-offset-2 hover:text-green-800"
      >
        {showTable ? t("data.hideTable") : t("data.showTable")}
      </button>
      {showTable ? <div className="mt-2">{table}</div> : null}
    </section>
  );
}

export interface LinePoint {
  label: string;
  value: number;
  prevValue?: number | null;
}

/** Biểu đồ đường (timeseries): đường hiện tại + đường kỳ trước (nét đứt). */
export function LineChart({
  points,
  locale,
  currentLabel,
  prevLabel,
  title,
}: {
  points: LinePoint[];
  locale: Locale;
  currentLabel?: string;
  prevLabel?: string;
  title: string;
}) {
  const { t } = useLocale();
  if (points.length === 0) return <p className="text-sm text-gray-500">{t("data.noData")}</p>;
  const W = 640;
  const H = 260;
  const PAD = { l: 48, r: 12, t: 12, b: 28 };
  const values = points.flatMap((p) => [p.value, p.prevValue ?? p.value]);
  let min = minOf(values);
  let max = maxOf(values);
  if (max === min) max = min + 1;
  const pad = (max - min) * 0.1;
  min -= pad;
  max += pad;
  const x = (i: number) =>
    PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(points.length - 1, 1);
  const y = (v: number) => PAD.t + (1 - (v - min) / (max - min)) * (H - PAD.t - PAD.b);
  const line = (get: (p: LinePoint) => number | null | undefined) =>
    points
      .map((p, i) => {
        const v = get(p);
        return v === null || v === undefined ? null : `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      })
      .filter(Boolean)
      .join(" ");
  const ticks = [0, 1, 2, 3].map((i) => min + ((max - min) * i) / 3);
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));
  const hasPrev = points.some((p) => p.prevValue !== null && p.prevValue !== undefined);
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label={title}
        className="h-auto w-full"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(tick)} y2={y(tick)} stroke="#e5e7eb" />
            <text x={PAD.l - 6} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#6b7280">
              {formatCompact(tick, locale)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7280">
              {p.label}
            </text>
          ) : null,
        )}
        {hasPrev ? (
          <path d={line((p) => p.prevValue)} fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeDasharray="5 4" />
        ) : null}
        <path d={line((p) => p.value)} fill="none" stroke="#16a34a" strokeWidth="2" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill="#16a34a">
            <title>
              {p.label}: {formatNumber(p.value, locale)}
            </title>
          </circle>
        ))}
      </svg>
      {hasPrev && (prevLabel || currentLabel) ? (
        <p className="mt-2 flex items-center gap-4 text-xs text-gray-600">
          {currentLabel ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 bg-green-600" /> {currentLabel}
            </span>
          ) : null}
          {prevLabel ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-gray-400" /> {prevLabel}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export interface BarRow {
  label: string;
  value: number;
  sharePct?: number | null;
}

/** Cột ngang: nhãn + thanh tỉ lệ + giá trị (+ tỉ trọng nếu có). */
export function BarChart({
  rows,
  locale,
  maxRows,
}: {
  rows: BarRow[];
  locale: Locale;
  maxRows?: number;
}) {
  const { t } = useLocale();
  const shown = maxRows ? rows.slice(0, maxRows) : rows;
  if (shown.length === 0) return <p className="text-sm text-gray-500">{t("data.noData")}</p>;
  const max = maxOf(shown.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {shown.map((row, i) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-medium text-gray-800">{row.label}</span>
            <span className="tabular-nums text-gray-600">
              {formatNumber(row.value, locale)}
              {row.sharePct !== null && row.sharePct !== undefined
                ? ` · ${formatNumber(row.sharePct, locale, 1)}%`
                : ""}
            </span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max((row.value / max) * 100, 1)}%`,
                backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length],
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Biểu đồ tròn (donut) + chú thích; tổng ở giữa. */
export function DonutChart({
  rows,
  locale,
  total,
}: {
  rows: BarRow[];
  locale: Locale;
  total: number;
}) {
  const { t } = useLocale();
  if (rows.length === 0) return <p className="text-sm text-gray-500">{t("data.noData")}</p>;
  const R = 70;
  const C = 2 * Math.PI * R;
  // Tính offset từng lát TRƯỚC return (lint react-hooks/immutability cấm gán lại biến trong lúc render JSX).
  const segments = rows.reduce<
    { row: BarRow; offset: number; len: number }[]
  >((arr, row) => {
    const frac = total > 0 ? row.value / total : 0;
    const len = frac * C;
    const offset =
      arr.length === 0 ? 0 : arr[arr.length - 1].offset + arr[arr.length - 1].len;
    return [...arr, { row, offset, len }];
  }, []);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
      <svg viewBox="0 0 180 180" role="img" aria-label={t("data.venueTypeTitle")} className="h-44 w-44 shrink-0">
        <circle cx="90" cy="90" r={R} fill="none" stroke="#f3f4f6" strokeWidth="24" />
        {segments.map(({ row, offset, len }, i) => (
          <circle
            key={row.label}
            cx="90"
            cy="90"
            r={R}
            fill="none"
            stroke={CHART_PALETTE[i % CHART_PALETTE.length]}
            strokeWidth="24"
            strokeDasharray={`${Math.max(len - 2, 0)} ${C - Math.max(len - 2, 0)}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 90 90)"
          >
            <title>
              {row.label}: {formatNumber(row.value, locale)}
            </title>
          </circle>
        ))}
        <text x="90" y="86" textAnchor="middle" fontSize="18" fontWeight="700" fill="#111827">
          {formatCompact(total, locale)}
        </text>
        <text x="90" y="104" textAnchor="middle" fontSize="11" fill="#6b7280">
          {t("data.value")}
        </text>
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {rows.map((row, i) => (
          <li key={row.label} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-sm"
                style={{ backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length] }}
              />
              {row.label}
            </span>
            <span className="tabular-nums text-gray-600">
              {formatNumber(row.value, locale)}
              {row.sharePct !== null && row.sharePct !== undefined
                ? ` (${formatNumber(row.sharePct, locale, 1)}%)`
                : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
