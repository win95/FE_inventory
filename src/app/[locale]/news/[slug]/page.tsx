import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/RichText";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchArticleBySlug, fetchArticles } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchArticleBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/news/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/news/${slug}`, title: `${item.title} — AWING`, description: item.summary });
}

export default async function NewsDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchArticleBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const related = (await fetchArticles(loc, 200, undefined, "force-cache"))
    .filter((a) => a.slug !== slug && a.category === item.category)
    .sort((a, b) => (b.publishedDate ?? "").localeCompare(a.publishedDate ?? ""))
    .slice(0, 3);

  return (
    <PageShell title={item.title}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: item.title,
            description: item.summary,
            datePublished: item.publishedDate ?? undefined,
            author: { "@type": "Organization", name: "AWING" },
            publisher: { "@type": "Organization", name: "AWING" },
          }),
        }}
      />
      <p>{formatDate(item.publishedDate, loc)}</p>
      <p>{item.summary}</p>
      <RichText text={item.content} />
      <p>
        <a href={withLocale("/news", loc)}>{translate(loc, "news.backToList")}</a>
      </p>
      {related.length > 0 && (
        <>
          <h2>{translate(loc, "news.relatedTitle")}</h2>
          <EntityList
            items={related.map((a) => ({
              href: withLocale(`/news/${a.slug}`, loc),
              label: a.title,
            }))}
          />
        </>
      )}
    </PageShell>
  );
}