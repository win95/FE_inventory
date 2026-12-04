// Hàng xếp hạng kiểu Cloudflare Radar: hạng + tên + thanh bar dài theo
// thị phần + % in đậm căn phải. Dùng cho Top tỉnh và Top loại địa điểm
// (thay BarChart/danh sách cũ — đọc nhanh hơn, khớp ngôn ngữ Radar).
// Top tỉnh: mỗi hàng là nút bấm (bay tới tỉnh + mở panel chi tiết).

"use client";

import { formatNumber } from "@/lib/format";
import { useLocale } from "../LocaleProvider";

export interface TopRow {
  label: string;
  value: number;
  sharePct: number | null;
  /** Màu bar: Top tỉnh dùng xanh lá #4ade80, loại địa điểm dùng màu lát donut. */
  color: string;
  /** Mã tỉnh (key breakdown) — có thì hàng bấm được (bay tới tỉnh). */
  code?: string;
}

function RowContent({
  row,
  rank,
  maxValue,
}: {
  row: TopRow;
  rank: number;
  maxValue: number;
}) {
  const { locale } = useLocale();
  return (
    <>
      <span className="w-4 shrink-0 text-right font-mono text-neutral-500">
        {rank}
      </span>
      <span className="w-24 shrink-0 truncate text-neutral-300 sm:w-32">
        {row.label}
      </span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-neutral-800">
        <span
          className="block h-full rounded-full"
          style={{
            width: `${(row.value / maxValue) * 100}%`,
            backgroundColor: row.color,
          }}
        />
      </span>
      <span className="shrink-0 whitespace-nowrap text-right tabular-nums text-neutral-100">
        <span className="font-semibold">
          {row.sharePct !== null
            ? `${formatNumber(row.sharePct, locale, 1)}%`
            : "—"}
        </span>{" "}
        <span className="text-neutral-500">
          · {formatNumber(row.value, locale)}
        </span>
      </span>
    </>
  );
}

export default function TopRows({
  rows,
  onSelect,
}: {
  rows: TopRow[];
  /** Có thì mỗi hàng là nút bấm (Top tỉnh: bay tới tỉnh + mở panel). */
  onSelect?: (row: TopRow) => void;
}) {
  const maxValue = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="text-xs">
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(r)}
              className="flex w-full items-center gap-2.5 rounded-md px-1 py-1 text-left hover:bg-neutral-800/60 focus-visible:outline-2 focus-visible:outline-green-400"
            >
              <RowContent row={r} rank={i + 1} maxValue={maxValue} />
            </button>
          ) : (
            <div className="flex items-center gap-2.5 px-1 py-1">
              <RowContent row={r} rank={i + 1} maxValue={maxValue} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
