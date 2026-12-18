// Trang tỉnh (T-NetworkRegion): /network/regions/{province} — bản đơn giản
// (quyết định 4A 2026-12-02): KPI tỉnh + trend 30 ngày + top loại địa điểm
// + map nhỏ. Số liệu load client-side trong RegionDetail qua BFF /api/data
// (no-store) như trang /network — shell prerender không chứa số liệu
// theo tier. params là Promise ở Next 16 — phải await.

import { Suspense } from "react";
import { NetworkRegionDetail } from "@awing/network";
import NetworkHostProvider from "@/components/NetworkHostProvider";

export default async function RegionPage({
  params,
}: {
  params: Promise<{ province: string }>;
}) {
  const { province } = await params;
  return (
    <Suspense
      fallback={
        <div className="bg-neutral-950 p-4 text-sm text-neutral-500">
          Loading…
        </div>
      }
    >
      <NetworkHostProvider>
        <NetworkRegionDetail slug={province} />
      </NetworkHostProvider>
    </Suspense>
  );
}
