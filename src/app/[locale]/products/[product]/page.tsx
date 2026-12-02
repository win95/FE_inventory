// Product detail (template 03, Đợt 1 FE v1).
//
// - GIỮ block Strapi hiện có (hero bị lọc như trước; opportunity /
//   solutions / how-to-plan / showcase / lead-form qua applyBlockTitles +
//   BlocksBare). Seed hiện không có block stats ("dải số") hay block
//   "Three levels of measurement" nên không bổ sung gì từ 2 mục đó —
//   BlocksBare đã render block stats nếu admin thêm sau.
// - Showcase chỉ render khi Strapi trả về (block showcase); không bịa
//   case study.
// - Strapi trống/lỗi → fallback IA catalog (tên/slogan/goal/solutions),
//   blocks rỗng; slug không có trong catalog mới 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlocksBare from "@/components/blocks-bare";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { PageShell } from "@/components/page-shell";
import { PRODUCTS } from "@/lib/products";
import { applyBlockTitles, fetchProductBySlug } from "@/lib/strapi";
import type { CmsProduct } from "@/lib/types";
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
  const catalog = product ? null : PRODUCTS.find((p) => p.slug === slug);
  const name = product?.name ?? catalog?.name;
  if (!name) return pageMetadata({ locale: loc, path: `/products/${slug}`, title: "AWING", description: "" });
  return pageMetadata({
    locale: loc,
    path: `/products/${slug}`,
    title: `${name} — AWING`,
    description: product?.tagline || product?.description || catalog?.slogan || "",
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; product: string }>;
}) {
  const { locale, product: slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const cmsProduct = await fetchProductBySlug(loc, slug, "force-cache").catch(() => null);
  // Fallback IA catalog khi Strapi trống/lỗi (blocks rỗng, không bịa nội dung).
  const product: CmsProduct | null = cmsProduct ?? (() => {
    const catalog = PRODUCTS.find((p) => p.slug === slug);
    if (!catalog) return null;
    return {
      name: catalog.name,
      slug: catalog.slug,
      tagline: catalog.slogan,
      goal: catalog.goal,
      description: "",
      color: catalog.color,
      order: PRODUCTS.indexOf(catalog),
      coverUrl: null,
      solutions: catalog.solutions.map((s) => ({ name: s.name, slug: s.slug, summary: "" })),
      blocks: [],
    };
  })();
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
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "prod.listTitle"), url: localizedUrl(loc, "/products") },
              { name: product.name, url: localizedUrl(loc, `/products/${product.slug}`) },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "prod.listTitle"), href: withLocale("/products", loc) },
          { label: product.name },
        ]}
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
