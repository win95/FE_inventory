// Proxy Data API v1 qua factory của @awing/network (phương án D, 2026-12-13) — allowlist/cookie/XFF giữ nguyên.
import { createDataProxyHandler } from "@awing/network/server";
import { BACKEND_URL } from "@/lib/backend";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export const GET = createDataProxyHandler({
  backendUrl: BACKEND_URL,
  sessionCookie: SESSION_COOKIE,
});
