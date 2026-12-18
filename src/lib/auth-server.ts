// Gọi backend FastAPI từ route handler /api/auth/* (chỉ phía server).
// Không dùng proxy BFF ở đây: route handler tự gọi thẳng BACKEND_URL để
// đổi token lấy cookie / đọc hồ sơ, trình duyệt chỉ thấy same-origin
// /api/auth/* và không bao giờ thấy địa chỉ backend hay BE JWT.
import { BACKEND_URL, isBackendConfigured } from "./backend";

export interface BeResult {
  status: number;
  body: unknown;
}

export async function beFetch(path: string, init?: RequestInit): Promise<BeResult> {
  if (!isBackendConfigured()) {
    return {
      status: 503,
      body: { error: { code: "BACKEND_NOT_CONFIGURED", message: "BACKEND_URL chưa cấu hình." } },
    };
  }
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    return {
      status: 502,
      body: { error: { code: "BACKEND_UNREACHABLE", message: "Không kết nối được backend." } },
    };
  }
  let body: unknown = null;
  try {
    body = (await res.json()) as unknown;
  } catch {
    // Body không phải JSON — giữ null, caller trả lỗi chung.
  }
  return { status: res.status, body };
}

/** Lấy message lỗi BE (format {"error": {code, message}}) để chuyển tiếp. */
export function beErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    const err = (body as { error?: { message?: unknown } }).error;
    if (err && typeof err.message === "string" && err.message.length > 0) return err.message;
  }
  return fallback;
}
