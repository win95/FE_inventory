// Thao tác tài khoản từ trình duyệt (FE 69, Đợt 4).
//
// Trình duyệt không giữ BE JWT nên mọi thao tác ghi đều đi qua route
// handler same-origin /api/account/* (đọc cookie phiên phía server rồi
// gọi BE kèm Authorization). Chỉ gọi các hàm này từ client component.
// Export là link tải thẳng: <a href="/api/account/export?format=json">.
import { ApiError } from "./errors";
import type { MePatchInput, MeProfile } from "./types";

function parseError(res: Response, body: unknown, fallback: string): ApiError {
  let code: string | undefined;
  let message = fallback;
  if (typeof body === "object" && body !== null && "error" in body) {
    const err = (body as { error?: { code?: string; message?: string } }).error;
    if (err?.code) code = err.code;
    if (err?.message) message = err.message;
  }
  return new ApiError(message, res.status, code);
}

/** PATCH hồ sơ qua /api/account/profile — trả hồ sơ mới từ BE. */
export async function updateProfile(payload: MePatchInput): Promise<MeProfile> {
  let res: Response;
  try {
    res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError("Không kết nối được máy chủ.", 0);
  }
  let body: unknown = null;
  try {
    body = (await res.json()) as unknown;
  } catch {
    // Body lỗi không phải JSON — dùng thông báo chung bên dưới.
  }
  if (!res.ok) throw parseError(res, body, "Không lưu được hồ sơ.");
  return body as MeProfile;
}

/** Xoá 1 view đã lưu qua /api/account/views/[id]. */
export async function deleteSavedView(viewId: number): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/account/views/${viewId}`, { method: "DELETE" });
  } catch {
    throw new ApiError("Không kết nối được máy chủ.", 0);
  }
  if (res.ok) return;
  let body: unknown = null;
  try {
    body = (await res.json()) as unknown;
  } catch {
    // Body lỗi không phải JSON — dùng thông báo chung bên dưới.
  }
  throw parseError(res, body, "Không xoá được view.");
}

/** Xoá tài khoản qua /api/account (route handler xoá luôn cookie phiên). */
export async function deleteAccount(): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/account", { method: "DELETE" });
  } catch {
    throw new ApiError("Không kết nối được máy chủ.", 0);
  }
  if (res.ok) return;
  let body: unknown = null;
  try {
    body = (await res.json()) as unknown;
  } catch {
    // Body lỗi không phải JSON — dùng thông báo chung bên dưới.
  }
  throw parseError(res, body, "Không xoá được tài khoản.");
}
