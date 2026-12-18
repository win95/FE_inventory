// DELETE /api/account — xoá tài khoản (FE 69, Đợt 4; NĐ 13).
//
// Route handler đọc token từ cookie phiên rồi gọi BE DELETE /v1/me phía
// server (trình duyệt không giữ JWT). BE ẩn danh hoá dữ liệu + xoá user
// Keycloak rồi thu hồi token đang gọi; thành công thì xoá luôn cookie
// phiên ở đây để trình duyệt đăng xuất ngay. BE 503 (Keycloak chưa xoá
// được nhưng BE đã ẩn danh) thì KHÔNG xoá cookie — user đăng nhập lại
// rồi thử xoá lần nữa theo thông báo BE.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { beErrorMessage, beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export async function DELETE() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "Cần đăng nhập lại." } },
      { status: 401 },
    );
  }
  const { status, body: beBody } = await beFetch("/v1/me", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status !== 200) {
    return NextResponse.json(
      {
        error: {
          code: "ACCOUNT_DELETE_FAILED",
          message: beErrorMessage(beBody, "Không xoá được tài khoản."),
        },
      },
      { status },
    );
  }
  const response = NextResponse.json({ deleted: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
