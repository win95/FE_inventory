// Search results (template 18, Đợt 2 FE v1) — khung theo template:
// H1 "Search results" + form tìm kiếm (ô input pill + nút Search) +
// dòng "{total} results for ..." + toggle "Search all languages" +
// tabs theo loại + danh sách kết quả nhóm theo loại (mỗi dòng: kind · path,
// tiêu đề, tóm tắt) + trợ giúp khi không tìm thấy + link ask our team.
//
// NGUỒN TÌM KIẾM (R1, đã kiểm chứng): trang gọi thẳng BE FastAPI qua
// searchContent() trong src/lib/api.ts → GET /api/search (KHÔNG có route
// handler src/app/api/search). BE đã khớp không dấu ở phía server
// (be-inventory/app/search.py: _fold NFD strip + đ→d, khớp mọi token
// trong title + summary + slug; router cho locale=vi|en|all) nên FE
// KHÔNG cần fold query trước khi gọi và không lọc client — chỉ cần gửi
// đúng q + locale. Kiểm chứng bằng logic: _fold("quảng cáo") =
// "quang cao" nên q="quang cao" khớp; xem báo cáo cuối đợt.
// - Toggle "tất cả ngôn ngữ": param locale=all đã có từ R1 (scope),
//   đợt này chỉ đổi UI từ <select> sang checkbox đúng template 18.
// - Case study độc lập (/case-studies/{slug}) KHÔNG có trong chỉ mục BE
//   (_COLLECTIONS chỉ có products/solutions/resources/articles→news/
//   events/jobs) nên tìm tên case study sẽ không ra — cần BE thêm
//   collection case-studies (coordinator quyết).
// - BE chỉ khớp title + summary + slug, không khớp industry/province:
//   gợi ý "thử tên ngành hoặc tỉnh" trong help box là hướng thử từ khóa,
//   không phải bộ lọc đã có.
import { connection } from "next/server";
import Link from "next/link";
import SearchResults from "@/components/search/SearchResults";
import { PageShell } from "@/components/page-shell";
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
      ? translate(loc, "searchpage.metaTitle")
      : translate(loc, "searchpage.metaTitleQuery", { q });
  return pageMetadata({
    locale: loc,
    path: "/search",
    title,
    description: translate(loc, "searchpage.metaDescription"),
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

  // Ngôn ngữ của dòng đếm (template: "... for "sampling" in English").
  const langLabel =
    scope === "all"
      ? translate(loc, "searchpage.langAll")
      : translate(loc, "searchpage.langCurrent");

  return (
    <PageShell title={translate(loc, "search.title")}>
      <form method="get" action={withLocale("/search", loc)} role="search" className="flex flex-col gap-4">
        <input type="hidden" name="tab" value={tab} />
        <div className="flex flex-wrap gap-2">
          <label htmlFor="search-q" className="sr-only">
            {translate(loc, "search.title")}
          </label>
          <input
            id="search-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={translate(loc, "search.placeholder")}
            className="h-14 min-w-0 flex-1 rounded-full border-2 border-ink bg-white px-5 text-lg font-medium text-ink outline-none focus:border-brand"
          />
          {/* Nút submit dùng <button> thường thay vì Button dùng chung: cần
              cao 56px khớp ô input, tránh xung đột h-12 (size lg) với h-14. */}
          <button
            type="submit"
            className="h-14 rounded-full bg-brand px-7 text-base font-bold text-white hover:bg-brand-dark"
          >
            {translate(loc, "search.submit")}
          </button>
        </div>

        {q !== "" && overview !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-500">
            <span>
              {translate(loc, "searchpage.resultsFor", { n: String(overview.total), q })}
              {` · ${translate(loc, "searchpage.inLanguage", { lang: langLabel })}`}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" name="locale" value="all" defaultChecked={scope === "all"} className="h-5 w-5" />
              {translate(loc, "searchpage.allLanguages")}
            </label>
          </div>
        )}
      </form>

      {q === "" && <p>{translate(loc, "searchpage.noQuery")}</p>}
      {q !== "" && overview === null && <p>{translate(loc, "searchpage.unavailable")}</p>}

      {q !== "" && overview !== null && (
        <>
          <div
            role="tablist"
            aria-label={translate(loc, "searchpage.tabListLabel")}
            className="mt-6 flex gap-1 overflow-x-auto border-b border-border"
          >
            {TABS.map((tb) => (
              <Link
                key={tb.id}
                role="tab"
                aria-selected={tab === tb.id}
                href={hrefFor({ tab: tb.id, page: 1 })}
                className={`inline-flex min-h-12 items-center gap-1 border-b-2 px-3.5 text-[15px] font-semibold whitespace-nowrap no-underline ${
                  tab === tb.id ? "border-brand text-ink" : "border-transparent text-neutral-500 hover:text-ink"
                }`}
              >
                {translate(loc, TAB_LABELS[tb.id])} <span className="font-medium text-neutral-500">({countFor(tb)})</span>
              </Link>
            ))}
          </div>
          <div className="mt-6">
            {data !== null && <SearchResults results={data.results} tab={tab} locale={loc} />}
          </div>
          {data !== null && data.total === 0 && (
            <>
              <p>
                {overview.total === 0
                  ? translate(loc, "searchpage.empty", { q })
                  : translate(loc, "searchpage.emptyTab")}
              </p>
              <div className="mt-4 rounded-xl bg-surface p-5 text-[15px] leading-6 text-ink">
                <strong>{translate(loc, "searchpage.cantFindTitle")}</strong>{" "}
                {translate(loc, "searchpage.cantFindHint")}{" "}
                <a href={withLocale("/about/contact", loc)}>{translate(loc, "searchpage.askTeam")}</a>.
              </div>
            </>
          )}
          {data !== null && data.total > 0 && (
            <ServerPagination
              page={page}
              totalPages={totalPages}
              hrefFor={(p) => hrefFor({ page: p })}
              prevLabel={translate(loc, "searchpage.prev")}
              nextLabel={translate(loc, "searchpage.next")}
              ariaLabel={translate(loc, "ui.pagination")}
            />
          )}
        </>
      )}
    </PageShell>
  );
}
