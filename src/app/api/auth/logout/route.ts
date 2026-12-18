// POST /api/auth/logout — đăng xuất (FE 67-68, R2-3).
//
// Gọi BE POST /v1/auth/logout với token trong cookie (best-effort — BE
// lỗi thì vẫn xoá cookie ở đây, token hết hạn sau tối đa 24h) rồi xoá
// cookie phiên. Không token thì vẫn 200 (đã đăng xuất rồi).
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export async function POST() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await beFetch("/v1/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Best-effort: BE lỗi thì token cũ vẫn bị thu hồi muộn nhất khi
      // hết hạn 24h; không chặn việc xoá cookie ở trình duyệt.
    }
  }
  const response = NextResponse.json({ loggedOut: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
