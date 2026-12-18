// Trang /network thống nhất kiểu Cloudflare Radar (P1–P4).
//
// 4 route cũ (/data, /data/explorer, /data/heatmap, /data/methodology)
// gộp thành 1 trang: ?view=overview|explorer
// (mặc định overview; view methodology đã BỎ 2026-12-02, view heatmap
// BỎ 2026-12-10 — không còn dữ liệu H3).
// 3 route cũ đã XÓA hẳn (D3 đổi 2026-12-01 23:20).
// 2026-12-02: đổi /data → /network (tran, quyết định 1B/2B/3A):
// route cũ /data* XÓA HẲN, không redirect; nhãn menu "Mạng lưới".
// /network/embed KHÔNG đụng.
//
// Số liệu từ Data API v1 qua /api/data (src/lib/data-api.ts), giữ ma
// trận phân quyền R2-2: guest 30d (khóa venue_type — nội dung khóa
// KHÔNG fetch), lead 90d, account 365d.
// Dữ liệu load client-side sau mount (BFF no-store) nên shell
// prerender KHÔNG chứa nội dung theo tier — an toàn với Next Data
// Cache / FE-cache @publira (xem §8.1 mục 1).
// ArcLayer: KHÔNG có (D2 arcs bỏ hẳn — không có dữ liệu OD thật).

import { Suspense } from "react";
import { NetworkDashboard } from "@awing/network";
import NetworkHostProvider from "@/components/NetworkHostProvider";

export default function DataPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-neutral-950 p-4 text-sm text-neutral-500">
          Loading…
        </div>
      }
    >
      <NetworkHostProvider>
        <NetworkDashboard />
      </NetworkHostProvider>
    </Suspense>
  );
}
