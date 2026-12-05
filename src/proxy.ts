// Proxy locale (Docs §8.4, FE 4): locale theo đường dẫn /vi – /en,
// không chuyển hướng theo IP. Đường dẫn chưa có tiền tố locale được chuyển
// về /{locale} + đường dẫn, locale ưu tiên cookie awing_locale (nút EN/VI
// ghi), mặc định vi. Đường dẫn đã có /vi hoặc /en đi thẳng.
// Đổi từ middleware.ts sang proxy.ts (P0 K8s FE + cache): Next 16 đổi tên
// và proxy chạy Node.js runtime theo mặc định — middleware (Edge Runtime)
// biên dịch cả cache handler vào bundle edge, và @publira import
// node:timers/promises làm mọi request qua middleware 500
// ("Native module not found"). Proxy Node.js không gặp lỗi này.
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE_KEY, parseLocale } from "@/lib/i18n";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/").filter(Boolean)[0];
  const locale = first === "vi" || first === "en"
    ? first
    : parseLocale(request.cookies.get(LOCALE_COOKIE_KEY)?.value);
  // Bảo vệ /account/* (FE 68, R2-3): chưa đăng nhập thì về /account/login
  // kèm ?next= để đăng nhập xong quay lại. Chỉ kiểm tra CÓ cookie phiên
  // hay không — không verify JWT ở đây (BE verify thật khi trang /account
  // gọi /v1/me; token hết hạn / đã thu hồi thì trang tự chuyển về
  // /account/login).
  // /account/activate không bị chặn (kích hoạt từ link email khi chưa
  // đăng nhập); /account/login và /account/create cũng không (chúng nằm
  // dưới /account/* sau khi dời /signin, /signup — báo cáo header §1.3).
  const effectivePath =
    first === "vi" || first === "en"
      ? pathname
      : `/${locale}${pathname === "/" ? "" : pathname}`;
  const isAccountPage =
    effectivePath === `/${locale}/account` ||
    effectivePath.startsWith(`/${locale}/account/`);
  if (
    isAccountPage &&
    effectivePath !== `/${locale}/account/activate` &&
    effectivePath !== `/${locale}/account/login` &&
    effectivePath !== `/${locale}/account/create` &&
    !request.cookies.get(SESSION_COOKIE)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/account/login`;
    url.searchParams.set("next", effectivePath);
    return NextResponse.redirect(url);
  }
  if (first === "vi" || first === "en") return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // opengraph-image/twitter-image là file metadata ở gốc — không chuyển
    // hướng locale, nếu không URL ảnh OG bị 307 về /vi/opengraph-image (404).
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|twitter-image|_not-found|.*\\..*).*)",
  ],
};
