// 6 thẻ sản phẩm (template 01 HOME-02, Đợt 2 FE v1).
//
// Dữ liệu từ IA catalog (src/lib/products.ts): num/goal/tên/slogan/
// features giữ tiếng Anh ở cả 2 locale; mô tả dài lấy từ Strapi khi có,
// thiếu thì bỏ trống (không bịa). Cùng quy ước màu/badge với /products.
import Link from "next/link";
import { PRODUCTS, PRODUCT_HEX } from "@/lib/products";
import type { CmsProduct } from "@/lib/types";
import { translate, withLocale, type Locale } from "@/lib/i18n";

const DARK_BADGE_TEXT = new Set(["retail", "measurement"]);

export default function HomeProducts({
  locale,
  cmsProducts,
}: {
  locale: Locale;
  cmsProducts: CmsProduct[];
}) {
  const cmsBySlug = new Map(cmsProducts.map((p) => [p.slug, p]));

  return (
    <section className="site-container flex flex-col gap-10 py-22">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-3xl flex-col gap-3">
          <span className="text-xs leading-4 font-bold tracking-[0.14em] text-neutral-500">PRODUCTS</span>
          <h2 className="text-4xl leading-[1.3] font-extrabold tracking-tight text-ink">
            {translate(locale, "home.productsHeading")}
          </h2>
          <p className="text-lg leading-7 text-neutral-500">
            {translate(locale, "home.productsSubheading")}
          </p>
        </div>
        <Link
          href={withLocale("/products", locale)}
          className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
        >
          {translate(locale, "home.productsAll")} →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {PRODUCTS.map((product, index) => {
          const hex = PRODUCT_HEX[product.color];
          const cms = cmsBySlug.get(product.slug);
          const num = String(index + 1).padStart(2, "0");
          const badgeText = DARK_BADGE_TEXT.has(product.color) ? "#111318" : "#ffffff";
          return (
            <article
              key={product.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-border bg-white"
            >
              <div className="h-1.5" style={{ backgroundColor: hex.base }} />
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex h-7 min-w-10 items-center justify-center rounded-md px-2 text-sm font-extrabold"
                    style={{ backgroundColor: hex.base, color: badgeText }}
                  >
                    {num}
                  </span>
                  <span
                    className="text-xs leading-4 font-bold tracking-[0.06em]"
                    style={{ color: hex.dark }}
                  >
                    {product.goal}
                  </span>
                </div>
                <h3 className="text-xl leading-7 font-extrabold text-ink">AWING {product.name}</h3>
                <p className="text-base leading-6 font-semibold" style={{ color: hex.dark }}>
                  {product.slogan}
                </p>
                {cms?.description ? (
                  <p className="text-sm leading-5 text-neutral-500">{cms.description}</p>
                ) : null}
                <ul className="m-0 mt-1 flex list-none flex-wrap gap-1.5 p-0">
                  {product.features.map((feature) => (
                    <li
                      key={feature}
                      className="rounded-full px-2.5 py-1 text-[13px] leading-5 font-semibold text-ink"
                      style={{ backgroundColor: hex.light }}
                    >
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="flex-1" />
                <Link
                  href={withLocale(`/products/${product.slug}`, locale)}
                  className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold"
                  style={{ color: hex.dark }}
                >
                  {translate(locale, "prod.viewDetails")} →
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
