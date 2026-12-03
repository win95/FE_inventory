import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/RichText";
import CmsCoverImage from "@/components/news/CmsCoverImage";
import { EntityList } from "@/components/page-shell";
import { fetchArticleBySlug, fetchArticles } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { omitDuplicateLead } from "@/lib/omit-duplicate-lead";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchArticleBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/news/${slug}`, title: "AWING", description: "" });
  return pageMetadata({
    locale: loc,
    path: `/news/${slug}`,
    title: `${item.title} — AWING`,
    description: item.summary,
    image: item.coverUrl ? { url: item.coverUrl, width: 1280, height: 720, alt: item.title } : null,
  });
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

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: item.title,
    description: item.summary,
    datePublished: item.publishedDate ?? undefined,
    image: item.coverUrl ? [item.coverUrl] : undefined,
    author: { "@type": "Organization", name: "AWING" },
    publisher: { "@type": "Organization", name: "AWING" },
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CmsCoverImage src={item.coverUrl} alt={item.title} variant="hero" priority />
      <p className="mt-6 text-sm text-neutral-500">
        {formatDate(item.publishedDate, loc)}
        {item.category ? ` · ${item.category}` : ""}
      </p>
      <h1 className="mt-2 text-4xl leading-tight font-extrabold tracking-tight text-ink">{item.title}</h1>
      <div className="mt-6 max-w-3xl space-y-4 text-base leading-7 text-ink [&_a]:font-semibold [&_a]:text-brand [&_a]:hover:underline">
        {item.summary ? <p>{item.summary}</p> : null}
        <RichText text={omitDuplicateLead(item.content, item.summary)} />
        <p>
          <a href={withLocale("/news", loc)}>{translate(loc, "news.backToList")}</a>
        </p>
        {related.length > 0 && (
          <>
            <h2 className="mt-10 text-2xl font-extrabold tracking-tight">{translate(loc, "news.relatedTitle")}</h2>
            <EntityList
              items={related.map((a) => ({
                href: withLocale(`/news/${a.slug}`, loc),
                label: a.title,
              }))}
            />
          </>
        )}
      </div>
    </main>
  );
}
