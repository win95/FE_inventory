import type { Metadata } from "next";
import Link from "next/link";
import { EntityList, PageShell } from "@/components/page-shell";
import ServerPagination from "@/components/ServerPagination";
import { fetchArticles } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/news",
    title: `${translate(loc, "news.title")} — AWING`,
    description: translate(loc, "news.subtitle"),
  });
}

const PAGE_SIZE = 12;

export default async function NewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const category = typeof sp.category === "string" ? sp.category : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  const all = await fetchArticles(loc, 200, undefined, "force-cache");
  const categories = [...new Set(all.map((a) => a.category).filter((x): x is string => Boolean(x)))].sort();
  const sorted = [...all].sort((a, b) => (b.publishedDate ?? "").localeCompare(a.publishedDate ?? ""));
  const filtered = category ? sorted.filter((a) => a.category === category) : sorted;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const items = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hrefFor = (patch: Record<string, string>, nextPage?: number) => {
    const q = new URLSearchParams();
    if (patch.category || (category && !("category" in patch))) q.set("category", patch.category ?? category);
    if (nextPage !== undefined && nextPage > 1) q.set("page", String(nextPage));
    const s = q.toString();
    return withLocale(`/news${s ? `?${s}` : ""}`, loc);
  };

  return (
    <PageShell title={translate(loc, "news.title")}>
      <p>{translate(loc, "news.subtitle")}</p>
      <p>
        {translate(loc, "news.filterCategory")}:{" "}
        <Link href={hrefFor({ category: "" })}>{translate(loc, "news.filterAll")}</Link>
        {categories.map((c) => (
          <span key={c}>
            {" | "}
            <Link href={hrefFor({ category: c })}>{c}</Link>
          </span>
        ))}
      </p>
      <EntityList
        items={items.map((a) => ({
          href: withLocale(`/news/${a.slug}`, loc),
          label: a.title,
          meta: a.summary,
        }))}
      />
      <ServerPagination
        page={safePage}
        totalPages={totalPages}
        hrefFor={(p) => hrefFor({}, p)}
        prevLabel={translate(loc, "ui.prevPage")}
        nextLabel={translate(loc, "ui.nextPage")}
        ariaLabel={translate(loc, "ui.pagination")}
      />
    </PageShell>
  );
}