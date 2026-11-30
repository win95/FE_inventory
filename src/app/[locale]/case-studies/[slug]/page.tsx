import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/RichText";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchCaseStudies, fetchCaseStudyBySlug } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchCaseStudyBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/case-studies/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/case-studies/${slug}`, title: `${item.title} — AWING`, description: item.summary ?? "" });
}

export default async function CaseStudyDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchCaseStudyBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const related = (await fetchCaseStudies(loc, "force-cache")).filter((c) => c.slug !== slug).slice(0, 3);

  return (
    <PageShell title={item.title}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: item.title,
            description: item.summary ?? "",
            author: { "@type": "Organization", name: "AWING" },
            publisher: { "@type": "Organization", name: "AWING" },
          }),
        }}
      />
      <p>{item.industry}</p>
      {item.metricLabel && item.metricValue !== null ? (
        <p>
          {item.metricLabel}: {item.metricValue}
        </p>
      ) : null}
      <RichText text={item.summary ?? ""} />
      <p>
        <a href={withLocale("/customers", loc)}>{translate(loc, "customers.title")}</a>
      </p>
      {related.length > 0 && (
        <>
          <h2>{translate(loc, "res.relatedTitle")}</h2>
          <EntityList
            items={related.map((c) => ({
              href: withLocale(`/case-studies/${c.slug}`, loc),
              label: c.title,
            }))}
          />
        </>
      )}
    </PageShell>
  );
}