// GET /api/account/export — xuất dữ liệu của tôi (FE 69, Đợt 4; NĐ 13).
//
// Route handler đọc token từ cookie phiên rồi gọi BE GET /v1/me/export
// phía server (trình duyệt không giữ JWT) và stream thẳng response về
// trình duyệt để tải file — không parse body vì BE trả CSV dạng text khi
// ?format=csv. Mặc định JSON (BE trả object tổng hợp); ?format=csv thì BE
// trả text/csv kèm Content-Disposition attachment sẵn. JSON thì đặt tên
// file ở đây.
import { cookies } from "next/headers";
import { BACKEND_URL, isBackendConfigured } from "@/lib/backend";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return Response.json(
      { error: { code: "INVALID_TOKEN", message: "Cần đăng nhập lại." } },
      { status: 401 },
    );
  }
  if (!isBackendConfigured()) {
    return Response.json(
      { error: { code: "BACKEND_NOT_CONFIGURED", message: "BACKEND_URL chưa cấu hình." } },
      { status: 503 },
    );
  }
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/v1/me/export?format=${format}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return Response.json(
      { error: { code: "BACKEND_UNREACHABLE", message: "Không kết nối được backend." } },
      { status: 502 },
    );
  }
  if (!res.ok) {
    let message = "Không xuất được dữ liệu.";
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Body lỗi không phải JSON — dùng thông báo chung.
    }
    return Response.json(
      { error: { code: "EXPORT_FAILED", message } },
      { status: res.status },
    );
  }
  const headers = new Headers();
  const contentType = res.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const disposition = res.headers.get("content-disposition");
  if (disposition) {
    headers.set("content-disposition", disposition);
  } else {
    headers.set("content-disposition", 'attachment; filename="awing-my-data.json"');
  }
  return new Response(res.body, { status: 200, headers });
}
