import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// FE 13 — bảng 301 đọc từ redirects.json (BA bổ sung đủ 572 URL sau).
interface RedirectEntry {
  source: string;
  destination: string;
  permanent: boolean;
}

function loadRedirects(): RedirectEntry[] {
  const file = join(process.cwd(), "redirects.json");
  try {
    const data = JSON.parse(readFileSync(file, "utf8")) as {
      redirects: RedirectEntry[];
    };
    return data.redirects ?? [];
  } catch (err) {
    // File thiếu thì coi như chưa có redirect; file có mà lỗi cú pháp thì
    // FAIL BUILD luôn — im lặng bỏ qua sẽ khiến 301 biến mất không ai biết.
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
    throw err;
  }
}

// FE 11 — security headers (Docs §8.5). CSP phải cho phép:
// - 'unsafe-inline' cho script/style: Next.js chèn inline script lúc hydrate
//   + JSON-LD Organization/WebSite là inline script; Tailwind cần inline style.
// - connect-src chỉ 'self': kiến trúc BFF — trình duyệt chỉ nói chuyện với
//   Next.js (API + SSE qua same-origin /api/backend/*); không còn fetch
//   thẳng sang FastAPI/Strapi nên không cần mở origin ngoài.
// - img-src 'self' + data: + avatar Google (lh3.googleusercontent.com):
//   ảnh CMS đi qua /_next/image (same-origin) nên không cần origin Strapi.
// - GTM chỉ thêm vào script-src khi đã cấu hình NEXT_PUBLIC_GTM_ID.
function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function buildCsp(frameAncestors = "'none'"): string {
  const connectSrc = ["'self'", "https://tiles.openfreemap.org"];
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  // React dev mode cần eval() để dựng lại callstack khi debug; production
  // không dùng eval nên chỉ mở 'unsafe-eval' khi NODE_ENV khác production.
  if (process.env.NODE_ENV !== "production") scriptSrc.push("'unsafe-eval'");
  if (process.env.NEXT_PUBLIC_GTM_ID) scriptSrc.push("https://www.googletagmanager.com");
  // Turnstile (form lead): script + iframe challenge của Cloudflare — chỉ mở
  // khi đã cấu hình site key, nếu không CSP chặn widget và form không gửi được.
  const turnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  if (turnstile) scriptSrc.push("https://challenges.cloudflare.com");
  const frameSrc = ["https://www.google.com"];
  if (turnstile) frameSrc.push("https://challenges.cloudflare.com");
  const imgSrc = ["'self'", "data:", "blob:", "https://lh3.googleusercontent.com", "https://tiles.openfreemap.org"];
  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connectSrc.filter(Boolean).join(" ")}`,
    // FE Radar (/network): nền bản đồ OpenFreeMap dark — style JSON + vector
    // tile + glyph lấy qua fetch (connect-src), sprite + raster PNG qua
    // img. Chỉ mở đúng host này, không mở tile host chung.
    // MapLibre GL tạo web worker từ Blob URL để parse vector tile — CSP
    // không có worker-src thì trình duyệt fallback sang script-src và
    // chặn worker (basemap không render được). Mở worker-src + child-src
    // (fallback cho trình duyệt cũ) với blob:; KHÔNG mở blob: trong
    // script-src để tránh nới lỏng thực thi script.
    "worker-src 'self' blob:",
    "child-src blob:",
    // FE 50: bản đồ Google Maps nhúng trên /contact (iframe www.google.com).
    // Chỉ mở đúng origin này — không mở frame-src chung cho mọi site.
    `frame-src ${frameSrc.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: buildCsp() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HSTS chỉ có tác dụng trên HTTPS; trình duyệt bỏ qua header này trên HTTP.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// Widget nhúng /[locale]/network/embed: trang DUY NHẤT được phép nằm trong
// iframe site khác (snippet nhúng ở RadarTopBar). Cùng bộ header nhưng
// frame-ancestors mở (EMBED_FRAME_ANCESTORS, mặc định *) và không có
// X-Frame-Options. Header khác giữ nguyên.
const embedHeaders = securityHeaders
  .filter((h) => h.key !== "X-Frame-Options")
  .map((h) =>
    h.key === "Content-Security-Policy"
      ? { key: h.key, value: buildCsp(process.env.EMBED_FRAME_ANCESTORS || "*") }
      : h,
  );
// Regex path: mọi path TRỪ [/locale]/network/embed (Next áp mọi rule khớp,
// nên rule chung phải loại embed thì XFO DENY mới không lọt vào).
const EMBED_PATH = "(?:[a-z]{2}/)?network/embed(?:/.*)?";

const nextConfig: NextConfig = {
  // Output standalone để chạy trong Docker (xem Dockerfile): server Node
  // gọn nhẹ, chỉ cần .next/standalone + .next/static + public.
  output: "standalone",
  // @awing/network ship source TS/TSX (phương án D) — Next tự biên dịch.
  transpilePackages: ["@awing/network"],
  // BE 9 (tạm, R1): media Strapi local upload + next/image tối ưu
  // AVIF/WebP. Chưa có object storage/CDN riêng — khi có thì đổi
  // remotePatterns sang host CDN. Host Strapi đọc từ env lúc build/chạy.
  images: {
    formats: ["image/avif", "image/webp"],
    // next/image fetches Strapi via STRAPI_INTERNAL_URL (http://strapi:1337)
    // inside Compose; Next 16 blocks private IPs unless this is set.
    dangerouslyAllowLocalIP: true,
    remotePatterns: (() => {
      type Pattern = { protocol: "http" | "https"; hostname: string; port?: string; pathname: string };
      // Luôn có sẵn host Docker/local — không phụ thuộc env lúc build image (tránh
      // cmsImageSrc dùng http://strapi:1337 mà bundle cũ không allow-list).
      const patterns: Pattern[] = [
        { protocol: "http", hostname: "localhost", port: "1337", pathname: "/**" },
        { protocol: "http", hostname: "127.0.0.1", port: "1337", pathname: "/**" },
        { protocol: "http", hostname: "strapi", port: "1337", pathname: "/**" },
      ];
      const add = (origin: string | null | undefined) => {
        const resolved = originOf(origin ?? undefined);
        if (!resolved) return;
        const url = new URL(resolved);
        const protocol = url.protocol.replace(":", "") as "http" | "https";
        const port = url.port || undefined;
        if (patterns.some((p) => p.protocol === protocol && p.hostname === url.hostname && p.port === port)) {
          return;
        }
        patterns.push({ protocol, hostname: url.hostname, port, pathname: "/**" });
      };
      add(process.env.NEXT_PUBLIC_STRAPI_URL);
      add(process.env.STRAPI_INTERNAL_URL);
      return patterns;
    })(),
    // P0 K8s FE + cache: ảnh tối ưu đi qua cacheHandler số ít (kind
    // IMAGE) để dùng chung Redis + disk thay vì nằm local từng pod.
    customCacheHandler: true,
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // P0 K8s FE + cache (§4.1 thiết kế): cả 2 interface cache đều dùng
  // chung Redis qua wrapper đa tầng (cache-handlers/) — chỉ gắn một bên
  // thì bên còn lại vẫn nằm local từng pod, sai mục đích.
  // - cacheHandler (số ít): ISR, Route Handler, fetch/unstable_cache,
  //   next/image (optimizer tích hợp).
  // - cacheHandlers (số nhiều): "use cache" / "use cache: remote".
  // KHÔNG đặt cacheMaxMemorySize: 0 (ví dụ mẫu của @publira đặt 0) —
  // giữ in-memory cache mặc định 50 MB/pod làm tầng L1 phía trước
  // handler số ít; tầng L1 cho "use cache" nằm trong wrapper.
  cacheHandler: import.meta.resolve("./cache-handlers/incremental.mjs"),
  cacheHandlers: {
    default: import.meta.resolve("./cache-handlers/use-cache.mjs"),
    remote: import.meta.resolve("./cache-handlers/use-cache.mjs"),
  },
  // P0 K8s FE + cache (§2.1, §6.1 thiết kế): profile thời gian sống cho
  // hàm "use cache". Tag invalidation khi Strapi publish vẫn là cơ chế
  // làm mới chính; cacheLife chỉ lo làm mới nền định kỳ.
  // - content: nội dung CMS — revalidate 1 giờ, expire 7 ngày.
  // - global: single Global + năm bản quyền — đổi rất hiếm, revalidate
  //   1 ngày, expire 30 ngày.
  cacheLife: {
    content: {
      stale: 600, // 10 phút
      revalidate: 3600, // 1 giờ
      expire: 604800, // 7 ngày
    },
    global: {
      stale: 1800, // 30 phút
      revalidate: 86400, // 1 ngày
      expire: 2592000, // 30 ngày
    },
  },
  // P0 K8s FE + cache (§4.2 thiết kế): BUILD_ID ổn định theo commit —
  // rolling update không 404 JS chunk, key Redis namespace theo BUILD_ID
  // nên deploy mới không đọc nhầm cache deploy cũ. CI build image với
  // --build-arg GIT_SHA=<commit> (hoặc tag image bằng commit SHA).
  // trim() + || để chuỗi rỗng (ARG không truyền) cũng rơi về "dev".
  generateBuildId: () => process.env.GIT_SHA?.trim() || process.env.IMAGE_TAG?.trim() || "dev",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: `/:path((?!${EMBED_PATH}$).*)`, headers: securityHeaders },
      { source: `/:path(${EMBED_PATH})`, headers: embedHeaders },
    ];
  },
  async redirects() {
    // B2 (FE v1) — 301 Docs §4.3: URL tin cũ /{locale}/media/news/{slug}
    // → /{locale}/resources/news/{slug} (118 bài; đợt này CHỈ pattern
    // news, các redirect cũ khác vẫn chờ bảng BA). Pattern theo doc
    // redirects của Next 16 (/:locale/...); permanent: true → Next trả
    // 308, Google coi tương đương 301 (như ghi chú ở
    // scripts/test-redirects.mjs).
    // /{locale}/media/news không slug → trang danh sách tin.
    // Báo cáo header (12/2026): các route dời — /signin → /account/login,
    // /signup → /account/create, /news → /resources/news, /events →
    // /resources/events, /contact|careers|partners|customers|investors →
    // /about/* — đều 308 về đích mới (cả dạng có :slug).
    return [
      ...loadRedirects(),
      { source: "/:locale(vi|en)/media/news/:slug", destination: "/:locale/resources/news/:slug", permanent: true },
      { source: "/:locale(vi|en)/media/news", destination: "/:locale/resources/news", permanent: true },
      { source: "/:locale(vi|en)/signin", destination: "/:locale/account/login", permanent: true },
      { source: "/:locale(vi|en)/signup", destination: "/:locale/account/create", permanent: true },
      { source: "/:locale(vi|en)/news/:slug", destination: "/:locale/resources/news/:slug", permanent: true },
      { source: "/:locale(vi|en)/news", destination: "/:locale/resources/news", permanent: true },
      { source: "/:locale(vi|en)/events/:slug", destination: "/:locale/resources/events/:slug", permanent: true },
      { source: "/:locale(vi|en)/events", destination: "/:locale/resources/events", permanent: true },
      { source: "/:locale(vi|en)/contact", destination: "/:locale/about/contact", permanent: true },
      { source: "/:locale(vi|en)/careers/:slug", destination: "/:locale/about/careers/:slug", permanent: true },
      { source: "/:locale(vi|en)/careers", destination: "/:locale/about/careers", permanent: true },
      { source: "/:locale(vi|en)/partners", destination: "/:locale/about/partners", permanent: true },
      { source: "/:locale(vi|en)/customers", destination: "/:locale/about/clients", permanent: true },
      { source: "/:locale(vi|en)/investors", destination: "/:locale/about/investors", permanent: true },
    ];
  },
};

export default nextConfig;
