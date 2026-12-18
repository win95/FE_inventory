// Phiên đăng nhập tài khoản website (FE 67-68, R2-3).
//
// BE 40c: tài khoản nằm ở Keycloak, BE phát JWT 24h sau khi đăng nhập
// (direct grant / OIDC callback). Trình duyệt KHÔNG giữ JWT: route
// handler /api/auth/* đổi token lấy cookie httpOnly `awing_session`;
// client chỉ gọi 3 route này để đăng nhập / đăng xuất / đọc phiên.
// Luồng Google SSO cũ (localStorage + ?auth_token= lưu thẳng) đã bỏ —
// token OIDC từ callback (?auth_token=) giờ cũng đi qua /api/auth/oidc
// để route handler xác thực với BE trước khi đặt cookie.
//
// Sự kiện nội bộ: component dùng useSyncExternalStore / useEffect đăng ký
// sự kiện này để đọc lại phiên khi đăng nhập/đăng xuất, không cần setState
// trong effect.
import { ApiError } from "./errors";
import type { SessionUser } from "./types";

export type { SessionUser } from "./types";

export const AUTH_CHANGE_EVENT = "awing-auth-change";

export function notifyAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

interface SessionResponse {
  authenticated: boolean;
  user?: SessionUser;
}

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

/** Đọc phiên hiện tại từ cookie (qua route handler, không đọc JWT ở client). */
export async function getSession(): Promise<SessionUser | null> {
  let res: Response;
  try {
    res = await fetch("/api/auth/session", { credentials: "same-origin" });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  try {
    const body = (await res.json()) as SessionResponse;
    return body.authenticated && body.user ? body.user : null;
  } catch {
    return null;
  }
}

/** Đăng nhập bằng email + mật khẩu (route handler gọi BE direct grant). */
export async function loginAccount(email: string, password: string): Promise<SessionUser> {
  let res: Response;
  try {
    res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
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
  if (!res.ok) throw parseError(res, body, "Đăng nhập thất bại.");
  const user = (body as { user?: SessionUser }).user;
  if (!user) throw new ApiError("Đăng nhập thất bại.", res.status);
  notifyAuthChange();
  return user;
}

/** Đăng xuất: route handler gọi BE logout (thu hồi token) rồi xoá cookie. */
export async function logoutAccount(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch {
    // Lỗi mạng ở đây cũng coi như đã đăng xuất ở phía trình duyệt — cookie
    // chỉ xoá được khi route handler trả về, nhưng phiên server đã hết
    // hiệu lực khi token hết hạn; không chặn người dùng ở lại trang.
  }
  notifyAuthChange();
}

/** Đổi token OIDC (?auth_token= sau callback Keycloak) lấy cookie phiên. */
export async function exchangeOidcToken(token: string): Promise<SessionUser | null> {
  let res: Response;
  try {
    res = await fetch("/api/auth/oidc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  let body: unknown = null;
  try {
    body = (await res.json()) as unknown;
  } catch {
    return null;
  }
  const user = (body as { user?: SessionUser }).user;
  if (!user) return null;
  notifyAuthChange();
  return user;
}
