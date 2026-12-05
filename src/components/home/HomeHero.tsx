// Hero trang Home (template 01, Đợt 2 FE v1) — KHUNG theo template.
//
// - H1 lấy từ Strapi single Home (heroTitle theo locale), thiếu thì rơi về
//   key i18n home.heroTitleFallback. Eyebrow "REAL PLACES · REAL PEOPLE ·
//   REAL IMPACT" là slogan thương hiệu, giữ tiếng Anh theo template 01.
// - Product picker: chọn 1 trong 6 sản phẩm → spotlight đổi theo
//   (client state thuần, không setState trong effect).
// - Ảnh spotlight chỉ hiện khi CMS có coverUrl (seed hiện 0 file media
//   nên khung chạy không ảnh); mô tả chỉ hiện khi CMS có description —
//   không bịa số liệu, không placeholder giả.
// - Tên/goal/slogan/features giữ tiếng Anh ở cả 2 locale (quy ước
//   src/lib/products.ts); nhãn giao diện dùng key i18n home.hero*.
"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PRODUCT_HEX, type ProductColor } from "@/lib/products";
import { translate, withLocale, type Locale } from "@/lib/i18n";

export interface HeroProductItem {
  slug: string;
  name: string;
  slogan: string;
  goal: string;
  color: ProductColor;
  /** Mô tả dài từ Strapi (trống khi seed chưa có products). */
  description: string;
  /** Ảnh cover đã qua cmsImageSrc ở page (server) — URL cho next/image
   *  (/_next/image, same-origin). Client component KHÔNG gọi cmsImageSrc
   *  trực tiếp: khi STRAPI_INTERNAL_URL được set (compose/k8s) thì server
   *  trả URL nội bộ còn browser trả URL public → lệch nhau gây hydration
   *  mismatch. Null thì spotlight hiện empty-state (caption + hint). */
  coverUrl: string | null;
}

// Chữ trên badge số: trắng cho đỏ/xanh/tím/xanh lá, chữ đậm trên nền
// cam/vàng (PRODUCT_HEX không có trường "on") — cùng quy ước /products.
const DARK_BADGE_TEXT = new Set<ProductColor>(["retail", "measurement"]);

export default function HomeHero({
  locale,
  title,
  subtitle,
  products,
}: {
  locale: Locale;
  title: string;
  subtitle: string;
  products: HeroProductItem[];
}) {
  const [selected, setSelected] = useState(0);
  const current = products[selected] ?? products[0];
  const eyebrow = "REAL PLACES · REAL PEOPLE · REAL IMPACT";

  return (
    <section className="site-container pt-10 pb-16 sm:pt-16">
      <div className="flex flex-wrap gap-12">
        <div className="flex min-w-80 flex-1 flex-col justify-center gap-6">
          <span className="text-xs leading-4 font-bold tracking-[0.14em] text-neutral-500">{eyebrow}</span>
          <h1 className="text-[40px] leading-[1.29] font-extrabold tracking-tight text-ink sm:text-5xl">
            {title}
          </h1>
          <p className="max-w-xl text-lg leading-7 text-neutral-500">{subtitle}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={withLocale("/network", locale)}
              className="inline-flex h-[52px] items-center rounded-full bg-brand px-7 text-base font-bold text-white"
            >
              {translate(locale, "home.heroGetData")} →
            </Link>
            <Link
              href={withLocale("/about/contact", locale)}
              className="inline-flex h-[52px] items-center rounded-full border border-ink bg-white px-7 text-base font-bold text-ink"
            >
              {translate(locale, "home.heroTalkToUs")}
            </Link>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <span id="home-pick-label" className="text-sm leading-5 font-semibold text-ink">
              {translate(locale, "home.heroChooseProduct")}
            </span>
            <div role="tablist" aria-labelledby="home-pick-label" className="flex flex-wrap gap-2">
              {products.map((product, index) => {
                const hex = PRODUCT_HEX[product.color];
                const active = index === selected;
                return (
                  <button
                    key={product.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelected(index)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border py-1 pr-4 pl-1.5 text-sm leading-5 font-semibold text-ink"
                    style={{
                      borderColor: active ? hex.base : "var(--color-border)",
                      backgroundColor: active ? hex.light : "#ffffff",
                    }}
                  >
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold"
                      style={{
                        backgroundColor: hex.base,
                        color: DARK_BADGE_TEXT.has(product.color) ? "#111318" : "#ffffff",
                      }}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{product.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {current ? (
          <div
            role="tabpanel"
            className="flex min-w-80 flex-1 flex-col gap-4 rounded-xl p-6"
            style={{ backgroundColor: PRODUCT_HEX[current.color].light }}
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-white">
              <div
                className="absolute top-0 bottom-0 left-0 w-2"
                style={{ backgroundColor: PRODUCT_HEX[current.color].base }}
              />
              {current.coverUrl ? (
                <Image
                  src={current.coverUrl}
                  alt={current.name}
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-neutral-500">
                  <span className="text-sm font-semibold">
                    {translate(locale, "home.heroPhotoCaption", { context: current.name })}
                  </span>
                  <span className="text-xs leading-5">{translate(locale, "home.heroPhotoHint")}</span>
                </div>
              )}
            </div>
            <span
              className="text-xs leading-4 font-bold tracking-[0.08em]"
              style={{ color: PRODUCT_HEX[current.color].dark }}
            >
              {String(selected + 1).padStart(2, "0")} · {current.goal}
            </span>
            <h2 className="text-2xl leading-8 font-extrabold text-ink">AWING {current.name}</h2>
            <p
              className="text-lg leading-7 font-semibold"
              style={{ color: PRODUCT_HEX[current.color].dark }}
            >
              {current.slogan}
            </p>
            {current.description ? (
              <p className="text-base leading-6 text-neutral-500">{current.description}</p>
            ) : null}
            <Link
              href={withLocale(`/products/${current.slug}`, locale)}
              className="inline-flex min-h-11 items-center gap-1.5 self-start text-base font-bold"
              style={{ color: PRODUCT_HEX[current.color].dark }}
            >
              {translate(locale, "prod.viewDetails")} →
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
