// Product detail — khung theo template 03 (Đợt 1 + sửa review 03/12).
//
// Hero (breadcrumb, số + goal, H1 = tagline, mô tả, CTA) → Opportunity →
// lưới giải pháp → How to plan (nền tối) → Showcase → form lead.
// Dữ liệu từ Strapi blocks + catalog IA; thiếu block thì ẩn section,
// không bịa nội dung. Ảnh cover chỉ hiện khi CMS có.
import Link from "next/link";
import Image from "next/image";
import LeadForm from "@/components/LeadForm";
import BlocksBare from "@/components/blocks-bare";
import Breadcrumb from "@/components/ui/Breadcrumb";
import type { Block } from "@/lib/blocks";
import { PRODUCTS, PRODUCT_HEX } from "@/lib/products";
import { cmsImageSrc } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import type { CmsProduct } from "@/lib/types";

const DARK_BADGE = new Set(["retail", "measurement"]);

function firstBlock<T extends Block["type"]>(blocks: Block[], type: T): Extract<Block, { type: T }> | undefined {
  return blocks.find((b): b is Extract<Block, { type: T }> => b.type === type);
}

export default function ProductDetailView({
  locale,
  product,
}: {
  locale: Locale;
  product: CmsProduct;
}) {
  const catalog = PRODUCTS.find((p) => p.slug === product.slug);
  // order seed 1-based (1..6); product chỉ có trên CMS (không trong catalog)
  // thì số thứ tự = order, không lệch 1.
  const index = catalog ? PRODUCTS.indexOf(catalog) : Math.max(0, product.order - 1);
  const num = String(index + 1).padStart(2, "0");
  const hex = PRODUCT_HEX[product.color] ?? PRODUCT_HEX.retail;
  const badgeText = DARK_BADGE.has(product.color) ? "#111318" : "#ffffff";

  const opportunity = firstBlock(product.blocks, "opportunity");
  const solutionsBlock = firstBlock(product.blocks, "solutions");
  const plan = firstBlock(product.blocks, "how-to-plan");
  const showcase = firstBlock(product.blocks, "showcase");
  const lead = firstBlock(product.blocks, "lead-form");
  const handled = new Set(["hero", "opportunity", "solutions", "how-to-plan", "showcase", "lead-form"]);
  const leftovers = product.blocks.filter((b) => !handled.has(b.type));

  const solutionCards =
    (solutionsBlock?.solutions.length ? solutionsBlock.solutions : null) ??
    product.solutions.map((s) => ({
      name: s.name,
      summary: s.summary,
      href: withLocale(`/products/${product.slug}/${s.slug}`, locale),
    }));

  const heading = product.tagline || product.name;
  // URL cho next/image (/_next/image, same-origin — khớp CSP img-src 'self').
  const coverSrc = cmsImageSrc(product.coverUrl);

  return (
    <main>
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
          <Breadcrumb
            items={[
              { label: translate(locale, "footer.home"), href: withLocale("/", locale) },
              { label: translate(locale, "prod.listTitle"), href: withLocale("/products", locale) },
              { label: product.name },
            ]}
          />
          <div className="mt-8 flex flex-wrap items-start gap-12">
            <div className="flex min-w-0 flex-1 flex-col gap-5">
              <span className="inline-flex items-center gap-2.5">
                <span
                  className="inline-flex h-7 min-w-10 items-center justify-center rounded-md px-2 text-sm font-extrabold"
                  style={{ backgroundColor: hex.base, color: badgeText }}
                >
                  {num}
                </span>
                <span className="text-xs leading-4 font-bold tracking-[0.08em]" style={{ color: hex.dark }}>
                  {product.goal}
                </span>
              </span>
              <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{heading}</h1>
              {product.tagline ? (
                <p className="text-lg font-semibold" style={{ color: hex.dark }}>
                  AWING {product.name}
                </p>
              ) : null}
              {product.description ? (
                <p className="max-w-xl text-lg leading-7 text-neutral-500">{product.description}</p>
              ) : null}
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href={withLocale("/about/contact", locale)}
                  className="inline-flex h-[52px] items-center rounded-full bg-brand px-7 text-base font-bold text-white"
                >
                  {translate(locale, "home.heroGetData")}
                </Link>
                {solutionCards.length > 0 ? (
                  <a
                    href="#solutions"
                    className="inline-flex h-[52px] items-center rounded-full border border-ink bg-white px-7 text-base font-bold text-ink"
                  >
                    {translate(locale, "prod.seeSolutions")}
                  </a>
                ) : null}
              </div>
            </div>
            {coverSrc ? (
              <div className="relative aspect-[4/3] w-full max-w-md overflow-hidden rounded-xl border border-border bg-surface">
                <Image src={coverSrc} alt="" fill sizes="(min-width: 768px) 28rem, 100vw" className="object-cover" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {opportunity && opportunity.items.length > 0 ? (
        <section className="border-b border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-ink">{opportunity.title}</h2>
            <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {opportunity.items.map((item) => (
                <li key={item.title} className="rounded-xl border border-border bg-white p-6">
                  <p className="text-base font-bold text-ink">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-neutral-500">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {solutionCards.length > 0 ? (
        <section id="solutions" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-ink">
            {solutionsBlock?.title || translate(locale, "prod.pickSolution")}
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {solutionCards.map((s) => {
              const href = s.href || withLocale(`/products/${product.slug}`, locale);
              return (
                <Link
                  key={s.name}
                  href={href}
                  className="flex flex-col gap-2 rounded-xl border border-border bg-white p-6 text-ink no-underline hover:border-brand"
                >
                  <span className="text-lg font-bold">{s.name}</span>
                  {s.summary ? <span className="text-sm leading-6 text-neutral-500">{s.summary}</span> : null}
                  <span className="mt-auto pt-2 text-sm font-bold" style={{ color: hex.dark }}>
                    {translate(locale, "prod.viewDetails")} →
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {plan && plan.steps.length > 0 ? (
        <section className="bg-[#111318] text-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-extrabold tracking-tight">{plan.title}</h2>
            <ol className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {plan.steps.map((step, i) => (
                <li key={step.title} className="flex flex-col gap-2">
                  <span className="text-xs font-bold tracking-[0.08em] text-neutral-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="text-lg font-bold">{step.title}</span>
                  <span className="text-sm leading-6 text-neutral-300">{step.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {showcase && showcase.items.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-ink">{showcase.title}</h2>
          <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {showcase.items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-xl border border-border bg-white p-6 hover:border-brand">
                  <span className="text-lg font-bold text-ink">{item.title}</span>
                  {item.summary ? <span className="mt-2 block text-sm leading-6 text-neutral-500">{item.summary}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {leftovers.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="max-w-3xl space-y-4 text-base leading-7 text-ink">
            <BlocksBare blocks={leftovers} />
          </div>
        </section>
      ) : null}

      <section id="lead" className="border-t border-border" style={{ backgroundColor: hex.light }}>
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-ink">
              {lead?.title || translate(locale, "home.ctaHeading")}
            </h2>
            <p className="mt-3 text-base leading-7 text-neutral-500">{translate(locale, "home.ctaSubheading")}</p>
          </div>
          <div className="rounded-xl border border-border bg-white p-6">
            <LeadForm source={`product:${product.slug}`} />
          </div>
        </div>
      </section>
    </main>
  );
}
