// PATCH /api/account/profile — sửa hồ sơ tài khoản (FE 69, Đợt 4).
//
// Trình duyệt không giữ BE JWT nên không gọi thẳng BE: route handler đọc
// token từ cookie phiên rồi gọi BE PATCH /v1/me phía server, chuyển tiếp
// nguyên status + thông báo lỗi (401 token hết hạn, 429 sửa quá nhanh,
// 503 Keycloak chưa sẵn sàng). Chỉ chuyển tiếp các trường hồ sơ BE nhận
// (MePatchPayload) — email không sửa được qua endpoint này.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { beErrorMessage, beFetch } from "@/lib/auth-server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const PATCHABLE = [
  "name",
  "phone",
  "company",
  "industry",
  "brand",
  "regions",
  "notes",
  "consentMarketing",
] as const;

export async function PATCH(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "Cần đăng nhập lại." } },
      { status: 401 },
    );
  }
  let payload: unknown = null;
  try {
    payload = (await request.json()) as unknown;
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Thiếu dữ liệu hồ sơ." } },
      { status: 400 },
    );
  }
  const body = (payload ?? {}) as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  for (const key of PATCHABLE) {
    if (key in body) updates[key] = body[key];
  }
  const { status, body: beBody } = await beFetch("/v1/me", {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(updates),
  });
  if (status !== 200) {
    return NextResponse.json(
      {
        error: {
          code: "PROFILE_UPDATE_FAILED",
          message: beErrorMessage(beBody, "Không lưu được hồ sơ."),
        },
      },
      { status },
    );
  }
  // BE trả lại hồ sơ đầy đủ sau khi sửa (GET /v1/me shape).
  return NextResponse.json(beBody, { status: 200 });
}
