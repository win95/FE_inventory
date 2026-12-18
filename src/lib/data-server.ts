// Gọi Data API v1 từ server component / route handler (CHỈ phía
// server) — dùng cho Home snapshot (FE 62). Không dùng proxy BFF ở
// đây: server gọi thẳng BACKEND_URL, no-store (dữ liệu theo tầng không
// vào shared Next cache). Snapshot Home lấy dạng guest (không token):
// chỉ hiện M1–M4 công khai; views (Lead) không đưa lên Home.

import { BACKEND_URL, isBackendConfigured } from "./backend";
import type { SnapshotResponse } from "@awing/network/data-api";

/** GET /v1/snapshot dạng guest; lỗi / BE chưa cấu hình → null (Home hiện "—"). */
export async function fetchSnapshotServer(
  days = 7,
): Promise<SnapshotResponse | null> {
  if (!isBackendConfigured()) return null;
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/v1/snapshot?days=${days}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  try {
    return (await res.json()) as SnapshotResponse;
  } catch {
    return null;
  }
}
