// Dải 3 số trang /products (template 10 — REAL PLACES / REAL PEOPLE /
// REAL IMPACT), lấy từ snapshot Data API qua fetchSnapshot (pattern
// client như DataDashboard / network embed: fetch trong effect, BE chưa
// chạy hoặc lỗi thì giữ "—", không bịa số).
//
// Map CHỈ 2 ô rõ ràng: places → REAL PLACES, views → REAL PEOPLE
// (views chỉ lead+ — guest thấy "—", không fetch nội dung khóa).
// Ô REAL IMPACT không có map rõ (partners không phải impact) nên luôn
// "—" kèm ghi chú chờ BA chốt — xem báo cáo Đợt 1.
"use client";

import { useEffect, useState } from "react";
import { fetchSnapshot, type SnapshotResponse } from "@awing/network/data-api";
import { formatDate, formatNumber } from "@/lib/format";
import type { Locale } from "@/lib/i18n";

export interface SnapshotStatsLabels {
  places: string;
  people: string;
  impact: string;
  placesNote: string;
  peopleNote: string;
  /** Ghi chú ô IMPACT (chờ BA chốt) — hiện cùng "—". */
  pending: string;
  /** Mẫu "Số liệu cập nhật {date}" — {date} được thay bằng ngày asOf. */
  updatedTemplate: string;
}

function StatCell({
  value,
  label,
  note,
}: {
  value: string;
  label: string;
  note: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-surface px-5 py-4">
      <span className="text-3xl font-extrabold tracking-tight text-ink">{value}</span>
      <span className="text-xs font-bold tracking-[0.14em] text-neutral-500">{label}</span>
      <span className="text-xs leading-5 text-neutral-500">{note}</span>
    </div>
  );
}

export default function SnapshotStatsStrip({
  locale,
  labels,
}: {
  locale: Locale;
  labels: SnapshotStatsLabels;
}) {
  const [snap, setSnap] = useState<SnapshotResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchSnapshot()
      .then((s) => {
        if (!cancelled) setSnap(s);
      })
      .catch(() => {
        // BE/Strapi chưa chạy: giữ "—" ở cả 3 ô, trang không lỗi.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCell
          value={snap ? formatNumber(snap.places, locale) : "—"}
          label={labels.places}
          note={labels.placesNote}
        />
        <StatCell
          value={snap?.views !== undefined ? formatNumber(snap.views, locale) : "—"}
          label={labels.people}
          note={labels.peopleNote}
        />
        <StatCell value="—" label={labels.impact} note={labels.pending} />
      </div>
      {snap?.asOf.date ? (
        <p className="mt-2 text-xs text-neutral-500">
          {labels.updatedTemplate.replace("{date}", formatDate(snap.asOf.date, locale))}
        </p>
      ) : null}
    </div>
  );
}
