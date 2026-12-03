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
import ProductDetailView from "@/components/product/ProductDetailView";
import { cacheLife, cacheTag } from "next/cache";
import { PRODUCTS } from "@/lib/products";
import { fetchProductBySlug } from "@/lib/strapi";
import type { CmsProduct } from "@/lib/types";
import { translate, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";


async function getProduct(locale: Locale, slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag("strapi:products");
  return fetchProductBySlug(locale, slug, "force-cache").catch(() => null);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; product: string }>;
}): Promise<Metadata> {
  const { locale, product: slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const product = await getProduct(loc, slug);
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
  const cmsProduct = await getProduct(loc, slug);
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

  return (
    <>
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
      <ProductDetailView locale={loc} product={product} />
    </>
  );
}
