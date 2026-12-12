// Proxy cho Data API v1 (R2-2) — trình duyệt chỉ gọi cùng origin
// /api/data/v1/*, route handler này gắn xác thực rồi gọi BE.
//
// Xác thực (theo BFF, giống /api/auth/session): ưu tiên Authorization
// do client gửi (lead token), nếu không có thì đọc cookie httpOnly
// `awing_session` (= BE JWT 24h) phía server rồi gắn Bearer; không có
// gì cả thì gọi guest. Trình duyệt không bao giờ thấy BE JWT.
// Chỉ GET, chỉ forward /v1/{meta,snapshot,timeseries,breakdown,etl/*,
// partners/*, provinces/*, culture-points, transport-points}.
// /v1/* trả theo tầng/người dùng nên KHÔNG cache (no-store) — xem R1
// §10: dữ liệu theo tầng không vào shared Next cache.

import { cookies } from "next/headers";
import { BACKEND_URL, isBackendConfigured } from "@/lib/backend";
import { forwardedClientIp } from "@/lib/client-ip";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const ALLOWED_RESOURCES = new Set([
  "meta",
  "snapshot",
  "timeseries",
  "breakdown",
  "etl",
  // Phần B (2026-12-04): B3 /v1/partners/top, B4 /v1/provinces/top.
  "partners",
  "provinces",
  // Culture Points (Wikidata, CC0) — GET /v1/culture-points, mở cho guest.
  "culture-points",
  // Transport Points (OpenStreetMap, ODbL) — GET /v1/transport-points, mở cho guest.
  "transport-points",
]);
// Mỗi segment chỉ chữ/số/-/_ — Next đã decode params nên "..%2f" thành "../" trong segment; chặn để không thoát khỏi allowlist (path traversal).
const SAFE_SEGMENT = /^[A-Za-z0-9_-]+$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!isBackendConfigured()) {
    return new Response(
      JSON.stringify({
        error: { code: "backend_unconfigured", message: "Backend chưa cấu hình" },
      }),
      { status: 503, headers: { "content-type": "application/json" } },
    );
  }
  const { path } = await context.params;
  if (
    path.length < 2 ||
    path.length > 3 ||
    path[0] !== "v1" ||
    !ALLOWED_RESOURCES.has(path[1]) ||
    !path.every((seg) => SAFE_SEGMENT.test(seg))
  ) {
    return new Response(
      JSON.stringify({
        error: { code: "not_found", message: "Không tìm thấy" },
      }),
      { status: 404, headers: { "content-type": "application/json" } },
    );
  }
  const url = new URL(request.url);
  const target = `${BACKEND_URL}/${path.map((seg) => encodeURIComponent(seg)).join("/")}${url.search}`;
  const headers = new Headers();
  headers.set("accept", "application/json");
  // Lead token do client gửi kèm thắng cookie session (client chỉ gửi lead token khi không có session hợp lệ — account cao hơn lead).
  const auth = request.headers.get("authorization");
  if (auth) {
    headers.set("authorization", auth);
  } else {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) headers.set("authorization", `Bearer ${token}`);
  }
  // Ghi đè XFF bằng IP do proxy tin cậy ghi — không chuyển XFF client tự khai.
  const clientIp = forwardedClientIp(request);
  if (clientIp) headers.set("x-forwarded-for", clientIp);
  let res: Response;
  try {
    res = await fetch(target, { headers, cache: "no-store" });
  } catch {
    return new Response(
      JSON.stringify({
        error: { code: "backend_unavailable", message: "Không kết nối được backend" },
      }),
      { status: 502, headers: { "content-type": "application/json" } },
    );
  }
  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: {
      "content-type": res.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
    },
  });
}
