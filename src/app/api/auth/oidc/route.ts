// POST /api/auth/oidc — đổi token OIDC lấy cookie phiên (FE 67, R2-3).
//
// BE callback Keycloak redirect về FE kèm ?auth_token=<BE JWT> (xem
// app/routers/auth_keycloak.py): token đó KHÔNG được lưu thẳng vào
// localStorage như luồng Google cũ. Route handler này xác thực token
// bằng cách gọi BE GET /v1/me phía server — token giả / hết hạn / đã
// thu hồi đều bị BE từ chối — rồi mới đặt cookie httpOnly.
import { NextResponse } from "next/server";
import { beErrorMessage, beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

export async function POST(request: Request) {
  let payload: unknown = null;
  try {
    payload = (await request.json()) as unknown;
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Thiếu token." } },
      { status: 400 },
    );
  }
  const token = (payload as { token?: unknown } | null)?.token;
  if (typeof token !== "string" || token.length === 0) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Thiếu token." } },
      { status: 400 },
    );
  }
  const { status, body } = await beFetch("/v1/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status !== 200 || typeof body !== "object" || body === null) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_TOKEN",
          message: beErrorMessage(body, "Token đăng nhập không hợp lệ."),
        },
      },
      { status: status === 200 ? 502 : status },
    );
  }
  const profile = body as { id?: unknown; email?: unknown };
  if (typeof profile.id !== "string" || typeof profile.email !== "string") {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "Token đăng nhập không hợp lệ." } },
      { status: 401 },
    );
  }
  const response = NextResponse.json({
    user: {
      id: profile.id,
      email: profile.email,
      name: (body as { name?: unknown }).name ?? null,
      accountType: (body as { accountType?: unknown }).accountType ?? "prospect",
      leadId: (body as { leadId?: unknown }).leadId ?? null,
    },
  });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
