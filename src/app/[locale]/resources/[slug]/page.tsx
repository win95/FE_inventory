import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/RichText";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchResourceBySlug, fetchResources } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { omitDuplicateLead } from "@/lib/omit-duplicate-lead";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchResourceBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/resources/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/resources/${slug}`, title: `${item.title} — AWING`, description: item.summary });
}

const TYPE_LABEL: Record<string, DictKey> = { report: "res.typeReport", paper: "res.typePaper", "case-study": "res.typeCaseStudy" };

export default async function ResourceDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchResourceBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const related = (await fetchResources(loc, 100, undefined, "force-cache")).filter((r) => r.slug !== slug && r.type === item.type).slice(0, 3);
  const typeLabel = translate(loc, TYPE_LABEL[item.type] ?? "res.typeReport");

  return (
    <PageShell title={item.title}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: item.title,
            description: item.summary,
            datePublished: item.publishedDate ?? undefined,
            author: { "@type": "Organization", name: "AWING" },
            publisher: { "@type": "Organization", name: "AWING" },
          }),
        }}
      />
      <p>{typeLabel}</p>
      <p>{formatDate(item.publishedDate, loc)}</p>
      <p>{item.summary}</p>
      <RichText text={omitDuplicateLead(item.content, item.summary)} />
      <p>
        <a href={withLocale("/resources", loc)}>{translate(loc, "res.backToList")}</a>
      </p>
      {related.length > 0 && (
        <>
          <h2>{translate(loc, "res.relatedTitle")}</h2>
          <EntityList
            items={related.map((r) => ({
              href: withLocale(`/resources/${r.slug}`, loc),
              label: r.title,
            }))}
          />
        </>
      )}
    </PageShell>
  );
}