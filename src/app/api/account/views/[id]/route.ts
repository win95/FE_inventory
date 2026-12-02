// DELETE /api/account/views/[id] — xoá 1 view đã lưu (FE 69, Đợt 4).
//
// Route handler đọc token từ cookie phiên rồi gọi BE
// DELETE /v1/me/views/{id} phía server (trình duyệt không giữ JWT).
// BE trả { deleted: true } hoặc 404 VIEW_NOT_FOUND.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { beErrorMessage, beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, ctx: Ctx) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "Cần đăng nhập lại." } },
      { status: 401 },
    );
  }
  const { id } = await ctx.params;
  const viewId = Number(id);
  if (!Number.isInteger(viewId) || viewId <= 0) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "View không hợp lệ." } },
      { status: 400 },
    );
  }
  const { status, body: beBody } = await beFetch(`/v1/me/views/${viewId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status !== 200) {
    return NextResponse.json(
      {
        error: {
          code: "VIEW_DELETE_FAILED",
          message: beErrorMessage(beBody, "Không xoá được view."),
        },
      },
      { status },
    );
  }
  return NextResponse.json({ deleted: true }, { status: 200 });
}
