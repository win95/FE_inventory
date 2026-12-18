// POST /api/auth/login — đăng nhập bằng email + mật khẩu (FE 67, R2-3).
//
// Gọi BE POST /v1/auth/login (direct grant Keycloak) phía server; thành
// công thì đặt cookie httpOnly `awing_session` = BE JWT 24h và chỉ trả
// user về trình duyệt (không trả token). Lỗi BE được chuyển tiếp nguyên
// status + code để form hiện đúng thông báo (401 INVALID_CREDENTIALS,
// 429 RATE_LIMITED, 503 KEYCLOAK_UNAVAILABLE).
import { NextResponse } from "next/server";
import { beErrorMessage, beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";
import type { LoginResponse } from "@/lib/types";

export async function POST(request: Request) {
  let payload: unknown = null;
  try {
    payload = (await request.json()) as unknown;
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Thiếu email hoặc mật khẩu." } },
      { status: 400 },
    );
  }
  const body = (payload ?? {}) as { email?: unknown; password?: unknown };
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Thiếu email hoặc mật khẩu." } },
      { status: 400 },
    );
  }
  const { status, body: beBody } = await beFetch("/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (status !== 200 || typeof beBody !== "object" || beBody === null) {
    return NextResponse.json(
      {
        error: {
          code: "LOGIN_FAILED",
          message: beErrorMessage(beBody, "Đăng nhập thất bại."),
        },
      },
      { status },
    );
  }
  const login = beBody as Partial<LoginResponse>;
  if (typeof login.token !== "string" || !login.user) {
    return NextResponse.json(
      { error: { code: "LOGIN_FAILED", message: "Đăng nhập thất bại." } },
      { status: 502 },
    );
  }
  const response = NextResponse.json({ user: login.user });
  response.cookies.set(SESSION_COOKIE, login.token, sessionCookieOptions());
  return response;
}
