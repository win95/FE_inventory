// Products overview (template 10, Đợt 1 FE v1).
//
// - Hero + dải 3 số từ snapshot BE (SnapshotStatsStrip, client).
// - 6 thẻ sản phẩm từ IA catalog (src/lib/products.ts) — num/goal/tên/
//   slogan/features giữ tiếng Anh ở cả 2 locale như Figma; mô tả dài +
//   ảnh bìa lấy từ Strapi khi có, thiếu thì bỏ trống (không bịa).
// - 4 sản phẩm đầu dạng thẻ lớn, 2 sản phẩm cuối dạng hàng ngang (template).
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Breadcrumb from "@/components/ui/Breadcrumb";
import SnapshotStatsStrip from "@/components/SnapshotStatsStrip";
import { PRODUCTS, PRODUCT_HEX } from "@/lib/products";
import { cmsImageSrc, fetchProducts } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/products",
    title: loc === "en" ? "Products — AWING" : "Sản phẩm — AWING",
    description: translate(loc, "prod.listSubtitle"),
  });
}

// Chữ trên badge số: template dùng trắng cho đỏ/xanh/tím/xanh lá, chữ
// đậm trên nền cam/vàng (PRODUCT_HEX không có trường "on").
const DARK_BADGE_TEXT = new Set(["retail", "measurement"]);

export default async function ProductsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  // Strapi lỗi/trống thì trang vẫn dựng từ IA catalog (mô tả + ảnh bỏ trống).
  const cmsProducts = await fetchProducts(loc, "force-cache").catch(() => []);
  const cmsBySlug = new Map(cmsProducts.map((p) => [p.slug, p]));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "prod.listTitle"), url: localizedUrl(loc, "/products") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "prod.listTitle") },
        ]}
      />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-3xl flex-col gap-3">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">
            {translate(loc, "prod.listHeroTitle")}
          </h1>
          <p className="text-lg leading-7 text-neutral-500">{translate(loc, "prod.listHeroSubtitle")}</p>
        </div>
        <span className="text-right text-xs leading-5 font-bold tracking-[0.14em] text-neutral-500">
          {translate(loc, "prod.statsPlaces")}
          <br />
          {translate(loc, "prod.statsPeople")}
          <br />
          {translate(loc, "prod.statsImpact")}
        </span>
      </div>

      <div className="mt-8">
        <SnapshotStatsStrip
          locale={loc}
          labels={{
            places: translate(loc, "prod.statsPlaces"),
            people: translate(loc, "prod.statsPeople"),
            impact: translate(loc, "prod.statsImpact"),
            placesNote: translate(loc, "prod.statsPlacesNote"),
            peopleNote: translate(loc, "prod.statsPeopleNote"),
            pending: translate(loc, "prod.statsPending"),
            updatedTemplate: translate(loc, "prod.statsUpdated"),
          }}
        />
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {PRODUCTS.slice(0, 4).map((product, index) => {
          const hex = PRODUCT_HEX[product.color];
          const cms = cmsBySlug.get(product.slug);
          // URL cho next/image (/_next/image, same-origin — khớp CSP img-src 'self').
          const coverSrc = cmsImageSrc(cms?.coverUrl ?? null);
          const num = String(index + 1).padStart(2, "0");
          const badgeText = DARK_BADGE_TEXT.has(product.color) ? "#111318" : "#ffffff";
          return (
            <article
              key={product.slug}
              className="flex flex-col overflow-hidden rounded-xl"
              style={{ backgroundColor: hex.light }}
            >
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex h-8 items-center justify-center rounded-md px-2.5 text-[15px] font-extrabold"
                    style={{ backgroundColor: hex.base, color: badgeText }}
                  >
                    {num}
                  </span>
                  <span
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] leading-4 font-bold tracking-wide"
                    style={{ color: hex.dark }}
                  >
                    {product.goal}
                  </span>
                </div>
                <h2 className="text-[22px] leading-[30px] font-extrabold text-ink">
                  <span className="block text-base leading-[22px]">AWING</span>
                  {product.name}
                </h2>
                <p className="text-[17px] leading-[26px] font-bold" style={{ color: hex.dark }}>
                  {product.slogan}
                </p>
                {cms?.description ? <p className="text-sm leading-[21px] text-ink">{cms.description}</p> : null}
                <ul className="mt-1 grid grid-cols-2 gap-2">
                  {product.features.map((feature) => (
                    <li
                      key={feature}
                      className="rounded-lg bg-white px-2.5 py-2.5 text-center text-[13px] leading-[18px] font-semibold text-ink"
                    >
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              {coverSrc ? (
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <Image
                    src={coverSrc}
                    alt={product.name}
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : null}
              <Link
                href={withLocale(`/products/${product.slug}`, loc)}
                className="flex min-h-[72px] items-center justify-between gap-3 px-6 py-4 text-[15px] leading-[21px] font-bold"
                style={{ backgroundColor: hex.base, color: badgeText }}
              >
                <span>{translate(loc, "prod.viewDetails")}</span>
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white/30"
                >
                  →
                </span>
              </Link>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-6">
        {PRODUCTS.slice(4).map((product, i) => {
          const index = i + 4;
          const hex = PRODUCT_HEX[product.color];
          const num = String(index + 1).padStart(2, "0");
          const badgeText = DARK_BADGE_TEXT.has(product.color) ? "#111318" : "#ffffff";
          return (
            <Link
              key={product.slug}
              href={withLocale(`/products/${product.slug}`, loc)}
              className="flex flex-wrap items-center gap-6 rounded-xl px-7 py-6 text-ink"
              style={{ backgroundColor: hex.light }}
            >
              <span
                className="inline-flex h-8 items-center justify-center rounded-md px-2.5 text-[15px] font-extrabold"
                style={{ backgroundColor: hex.base, color: badgeText }}
              >
                {num}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1 sm:min-w-80">
                <span className="text-[22px] leading-[30px] font-extrabold">AWING {product.name}</span>
                <span className="text-xs leading-4 font-bold tracking-[0.12em]" style={{ color: hex.dark }}>
                  {product.goal}
                </span>
                <span className="text-[15px] leading-[22px]">{product.slogan}</span>
              </span>
              <span className="flex min-w-0 flex-[2] flex-wrap gap-2 sm:min-w-105">
                {product.features.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-full bg-white px-3 py-2 text-[13px] font-semibold text-ink"
                  >
                    {feature}
                  </span>
                ))}
              </span>
              <span className="min-w-50 flex-1 text-sm leading-5 text-neutral-500">
                {translate(loc, "prod.viewDetails")} →
              </span>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
