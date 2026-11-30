import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlocksBare from "@/components/blocks-bare";
import { PageShell } from "@/components/page-shell";
import { applyBlockTitles, fetchProductBySlug } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; product: string }>;
}): Promise<Metadata> {
  const { locale, product: slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const product = await fetchProductBySlug(loc, slug, "force-cache").catch(() => null);
  if (!product) return pageMetadata({ locale: loc, path: `/products/${slug}`, title: "AWING", description: "" });
  return pageMetadata({
    locale: loc,
    path: `/products/${slug}`,
    title: `${product.name} — AWING`,
    description: product.tagline || product.description,
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; product: string }>;
}) {
  const { locale, product: slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const product = await fetchProductBySlug(loc, slug, "force-cache");
  if (!product) notFound();

  const blocks = applyBlockTitles(
    product.blocks.filter((b) => b.type !== "hero"),
    {
      opportunity: translate(loc, "prod.opportunity"),
      solutions: translate(loc, "prod.solutionsTitle", { product: product.name }),
      howToPlan: translate(loc, "prod.howToPlan"),
      showcase: translate(loc, "prod.showcase"),
    },
  );

  return (
    <PageShell title={product.name}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "AWING", url: localizedUrl(loc, "/") },
              { name: translate(loc, "prod.listTitle"), url: localizedUrl(loc, "/products") },
              { name: product.name, url: localizedUrl(loc, `/products/${product.slug}`) },
            ]),
          ),
        }}
      />
      <p>{product.tagline}</p>
      <p>{product.goal}</p>
      {product.description ? <p>{product.description}</p> : null}
      <ul>
        {product.solutions.map((s) => (
          <li key={s.slug}>
            <a href={withLocale(`/products/${product.slug}/${s.slug}`, loc)}>{s.name}</a>
          </li>
        ))}
      </ul>
      <BlocksBare blocks={blocks} />
    </PageShell>
  );
}