// GET /api/auth/session — đọc phiên hiện tại (FE 67-68, R2-3).
//
// Đọc cookie `awing_session` rồi gọi BE GET /v1/me phía server để xác
// thực token thật (hết hạn / đã thu hồi / đã xoá đều 401 ở BE). Trả
// {authenticated: true, user} hoặc {authenticated: false} — client không
// bao giờ thấy JWT. Không cookie / BE 401 đều là chưa đăng nhập (200,
// không phải lỗi), để header không cần xử lý lỗi.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export async function GET() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ authenticated: false });
  const { status, body } = await beFetch("/v1/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status !== 200 || typeof body !== "object" || body === null) {
    return NextResponse.json({ authenticated: false });
  }
  const profile = body as { id?: unknown; email?: unknown };
  if (typeof profile.id !== "string" || typeof profile.email !== "string") {
    return NextResponse.json({ authenticated: false });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      id: profile.id,
      email: profile.email,
      name: (body as { name?: unknown }).name ?? null,
      accountType: (body as { accountType?: unknown }).accountType ?? "prospect",
      leadId: (body as { leadId?: unknown }).leadId ?? null,
    },
  });
}
