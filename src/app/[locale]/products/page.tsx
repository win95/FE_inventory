import type { Metadata } from "next";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchProducts } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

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

export default async function ProductsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const products = await fetchProducts(loc, "force-cache");

  return (
    <PageShell title={translate(loc, "prod.listTitle")}>
      <p>{translate(loc, "prod.listSubtitle")}</p>
      <EntityList
        items={products.map((p) => ({
          href: withLocale(`/products/${p.slug}`, loc),
          label: p.name,
          meta: p.tagline,
        }))}
      />
    </PageShell>
  );
}