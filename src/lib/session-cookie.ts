// Cookie phiên đăng nhập tài khoản website (FE 67-68, R2-3).
//
// Trình duyệt KHÔNG giữ BE JWT: route handler /api/auth/* đặt cookie
// httpOnly này sau khi BE xác thực xong; các request API cần xác thực đi
// qua server component / route handler đọc cookie rồi gọi BE kèm
// Authorization — trình duyệt không bao giờ thấy token. Secure chỉ bật ở
// production (cookie Secure trên http://localhost sẽ bị trình duyệt bỏ,
// làm hỏng đăng nhập ở dev).
export const SESSION_COOKIE = "awing_session";

/** BE JWT hết hạn sau 24h — cookie sống cùng thời gian đó. */
export const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;

export function sessionCookieOptions(): {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
  secure: boolean;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}
