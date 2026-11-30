import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlocksBare from "@/components/blocks-bare";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchCaseStudies, fetchSolutionBySlug, fetchSolutionsByProduct } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; product: string; solution: string }>;
}): Promise<Metadata> {
  const { locale, product, solution } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sol = await fetchSolutionBySlug(loc, solution, "force-cache").catch(() => null);
  if (!sol || sol.productSlug !== product) {
    return pageMetadata({ locale: loc, path: `/products/${product}/${solution}`, title: "AWING", description: "" });
  }
  return pageMetadata({
    locale: loc,
    path: `/products/${product}/${solution}`,
    title: `${sol.name} — ${sol.productName} — AWING`,
    description: sol.summary,
  });
}

export default async function SolutionDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; product: string; solution: string }>;
}) {
  const { locale, product: productSlug, solution: solutionSlug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sol = await fetchSolutionBySlug(loc, solutionSlug, "force-cache");
  if (!sol || sol.productSlug !== productSlug) notFound();
  const [siblings, caseStudies] = await Promise.all([
    fetchSolutionsByProduct(loc, productSlug, "force-cache"),
    fetchCaseStudies(loc, "force-cache"),
  ]);

  return (
    <PageShell title={sol.name}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "AWING", url: localizedUrl(loc, "/") },
              { name: translate(loc, "prod.listTitle"), url: localizedUrl(loc, "/products") },
              { name: sol.productName, url: localizedUrl(loc, `/products/${productSlug}`) },
              { name: sol.name, url: localizedUrl(loc, `/products/${productSlug}/${sol.slug}`) },
            ]),
          ),
        }}
      />
      <p>{sol.summary}</p>
      <p>
        <a href={withLocale(`/products/${productSlug}`, loc)}>{sol.productName}</a>
      </p>
      <BlocksBare blocks={sol.blocks} />
      <h2>{translate(loc, "prod.siblings", { product: sol.productName })}</h2>
      <EntityList
        items={siblings
          .filter((s) => s.slug !== sol.slug)
          .map((s) => ({
            href: withLocale(`/products/${productSlug}/${s.slug}`, loc),
            label: s.name,
          }))}
      />
      <h2>{translate(loc, "prod.showcase")}</h2>
      <EntityList
        items={caseStudies.slice(0, 3).map((cs) => ({
          href: withLocale(`/case-studies/${cs.slug}`, loc),
          label: cs.title,
        }))}
      />
    </PageShell>
  );
}