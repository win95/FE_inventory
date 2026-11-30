import { connection } from "next/server";
import Link from "next/link";
import { EntityList, PageShell } from "@/components/page-shell";
import ServerPagination from "@/components/ServerPagination";
import { searchContent, type SearchResponse } from "@/lib/api";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

const PAGE_SIZE = 12;

const TABS = [
  { id: "all", type: undefined, countKey: null },
  { id: "products", type: "products,solutions", countKey: "products" },
  { id: "resources", type: "resources", countKey: "resources" },
  { id: "events", type: "events", countKey: "events" },
  { id: "news", type: "news", countKey: "news" },
  { id: "careers", type: "jobs", countKey: "jobs" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const TAB_LABELS: Record<TabId, DictKey> = {
  all: "search.tabAll",
  products: "search.typeProducts",
  resources: "search.typeResources",
  events: "search.typeEvents",
  news: "search.typeNews",
  careers: "search.typeJobs",
};

export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/search">) {
  const { locale } = await params;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const title =
    q === ""
      ? loc === "en"
        ? "Search — AWING"
        : "Tìm kiếm — AWING"
      : loc === "en"
        ? `“${q}” — Search results — AWING`
        : `“${q}” — Kết quả tìm kiếm — AWING`;
  return pageMetadata({
    locale: loc,
    path: "/search",
    title,
    description:
      loc === "en"
        ? "Search AWING products, resources, events, news and jobs."
        : "Tìm sản phẩm, tài nguyên, sự kiện, tin tức và việc làm của AWING.",
  });
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[locale]/search">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const tab: TabId = TABS.some((tb) => tb.id === sp.tab) ? (sp.tab as TabId) : "all";
  const scope = sp.locale === "all" ? "all" : loc;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);

  const tabDef = TABS.find((tb) => tb.id === tab) ?? TABS[0];
  const [overview, tabRes]: [SearchResponse | null, SearchResponse | null] =
    q === ""
      ? [null, null]
      : await Promise.all([
          searchContent(q, { locale: scope, page, pageSize: PAGE_SIZE }, loc).catch(() => null),
          tabDef.type === undefined
            ? Promise.resolve(null)
            : searchContent(q, { locale: scope, type: tabDef.type, page, pageSize: PAGE_SIZE }, loc).catch(() => null),
        ]);

  const data = tab === "all" ? overview : tabRes;
  const facets = overview?.facets ?? {};
  const countFor = (tb: (typeof TABS)[number]): number => {
    if (tb.id === "all") return overview?.total ?? 0;
    if (tb.id === "products") return (facets.products ?? 0) + (facets.solutions ?? 0);
    return facets[tb.countKey as string] ?? 0;
  };
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const hrefFor = (patch: Record<string, string | number | undefined>) => {
    const merged = new URLSearchParams();
    if (q !== "") merged.set("q", q);
    merged.set("tab", tab);
    merged.set("locale", scope);
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) merged.delete(k);
      else merged.set(k, String(v));
    }
    return `${withLocale("/search", loc)}?${merged.toString()}`;
  };

  return (
    <PageShell title={translate(loc, "search.title")}>
      <form method="get" action={withLocale("/search", loc)}>
        <input type="hidden" name="tab" value={tab} />
        <label htmlFor="search-q">{loc === "vi" ? "Từ khóa" : "Keywords"}</label>
        <input id="search-q" name="q" type="text" defaultValue={q} />
        <label htmlFor="search-locale">{loc === "vi" ? "Ngôn ngữ" : "Language"}</label>
        <select id="search-locale" name="locale" defaultValue={scope}>
          <option value={loc}>{loc === "vi" ? "Tiếng Việt" : "English"}</option>
          <option value="all">{loc === "vi" ? "Tất cả" : "All"}</option>
        </select>
        <button type="submit">{loc === "vi" ? "Tìm" : "Search"}</button>
      </form>

      {q === "" && <p>{translate(loc, "searchpage.noQuery")}</p>}
      {q !== "" && overview === null && <p>{translate(loc, "searchpage.unavailable")}</p>}

      {q !== "" && overview !== null && (
        <>
          <p>{translate(loc, "searchpage.resultsFor", { n: String(overview.total), q })}</p>
          <p>
            {TABS.map((tb) => (
              <Link key={tb.id} href={hrefFor({ tab: tb.id, page: 1 })}>
                {translate(loc, TAB_LABELS[tb.id])} ({countFor(tb)})
              </Link>
            ))}
          </p>
          {data !== null && data.results.length > 0 && (
            <EntityList
              items={data.results.map((item) => ({
                href: withLocale(item.url, item.locale === "vi" || item.locale === "en" ? item.locale : loc),
                label: item.title,
                meta: item.summary,
              }))}
            />
          )}
          {data !== null && (
            <ServerPagination
              page={page}
              totalPages={totalPages}
              hrefFor={(p) => hrefFor({ page: p })}
              prevLabel={loc === "vi" ? "Trước" : "Previous"}
              nextLabel={loc === "vi" ? "Sau" : "Next"}
              ariaLabel={translate(loc, "ui.pagination")}
            />
          )}
        </>
      )}
    </PageShell>
  );
}