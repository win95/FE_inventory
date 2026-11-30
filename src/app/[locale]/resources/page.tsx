import type { Metadata } from "next";
import Link from "next/link";
import { EntityList, PageShell } from "@/components/page-shell";
import ServerPagination from "@/components/ServerPagination";
import { fetchResources } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/resources",
    title: `${translate(loc, "res.title")} — AWING`,
    description: translate(loc, "res.subtitle"),
  });
}

const PAGE_SIZE = 6;
const TYPE_LABEL: Record<string, DictKey> = { report: "res.typeReport", paper: "res.typePaper", "case-study": "res.typeCaseStudy" };

export default async function ResourcesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const type = typeof sp.type === "string" ? sp.type : "";
  const industry = typeof sp.industry === "string" ? sp.industry : "";
  const year = typeof sp.year === "string" ? sp.year : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  const all = await fetchResources(loc, 100, "publishedDate:desc", "force-cache");
  const industries = [...new Set(all.map((r) => r.industry).filter((x): x is string => Boolean(x)))].sort();
  const years = [...new Set(all.map((r) => (r.publishedDate ?? "").slice(0, 4)).filter(Boolean))].sort().reverse();

  const filtered = all.filter(
    (r) =>
      (!type || r.type === type) &&
      (!industry || r.industry === industry) &&
      (!year || (r.publishedDate ?? "").startsWith(year)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const items = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hrefFor = (patch: Record<string, string | undefined>, nextPage?: number) => {
    const q = new URLSearchParams();
    const next = { type, industry, year, ...(patch as Record<string, string>) };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    if (nextPage !== undefined && nextPage > 1) q.set("page", String(nextPage));
    const s = q.toString();
    return withLocale(`/resources${s ? `?${s}` : ""}`, loc);
  };

  return (
    <PageShell title={translate(loc, "res.title")}>
      <p>{translate(loc, "res.subtitle")}</p>
      <p>
        {Object.entries(TYPE_LABEL).map(([v, k]) => (
          <Link key={v} href={hrefFor({ type: v })}>
            {translate(loc, k)}
          </Link>
        ))}
        {industries.map((v) => (
          <Link key={v} href={hrefFor({ industry: v })}>
            {v}
          </Link>
        ))}
        {years.map((v) => (
          <Link key={v} href={hrefFor({ year: v })}>
            {v}
          </Link>
        ))}
      </p>
      <EntityList
        items={items.map((r) => ({
          href: withLocale(`/resources/${r.slug}`, loc),
          label: r.title,
          meta: r.summary,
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