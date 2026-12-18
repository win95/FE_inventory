// News list (template 17, Đợt 1B FE v1) — KHUNG theo template, không nội dung.
//
// Layout theo template 17: breadcrumb + H1 + ô tìm kiếm, chip lọc theo
// chuyên mục (đồng bộ URL ?category=), bài nổi bật = bài mới nhất trong
// tập đã lọc (nhãn news.featured + ngày + chuyên mục + tiêu đề + tóm tắt
// + Read more), danh sách thẻ tin (ngày / tiêu đề / tóm tắt / tag), nút
// "Load more" tăng số bài hiện qua URL ?limit= (mặc định 12, mỗi lần +12).
// ServerPagination cũ bỏ theo template — chỉ còn Load more.
//
// Dữ liệu: fetchArticles từ Strapi (seed có 236 bài/locale nên list render
// dữ liệu thật). Tìm kiếm ?q= theo tiêu đề + tóm tắt, không phân biệt dấu
// (normalize NFD + đ→d) và không phân biệt hoa/thường.
// Ảnh cover: fetchArticles trả coverUrl — featured + thẻ list hiện ảnh qua
// next/image; bài không có cover thì khối nền trung tính cùng tỉ lệ.
// Số mẫu trong template (118 bài, ngày/tháng mẫu, tiêu đề mẫu) KHÔNG copy.
import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import CmsCoverImage from "@/components/news/CmsCoverImage";
import { fetchArticles } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/resources/news",
    title: `${translate(loc, "news.title")} — AWING`,
    description: translate(loc, "news.subtitle"),
  });
}

const PAGE_SIZE = 12;
// Seed có 236 bài/locale — đọc đủ để Load more tới được bài cuối cùng.
const FETCH_LIMIT = 300;

/** Chuỗi tìm kiếm không dấu, không phân biệt hoa/thường (vd. "tin tuc" khớp "Tin tức"). */
function foldSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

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
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const limit = Math.max(
    PAGE_SIZE,
    Math.min(FETCH_LIMIT, Number(typeof sp.limit === "string" ? sp.limit : String(PAGE_SIZE)) || PAGE_SIZE),
  );

  const all = await fetchArticles(loc, FETCH_LIMIT, undefined, "force-cache");
  const categories = [...new Set(all.map((a) => a.category).filter((x): x is string => Boolean(x)))].sort();
  const sorted = [...all].sort((a, b) => (b.publishedDate ?? "").localeCompare(a.publishedDate ?? ""));
  const needle = foldSearch(q);
  const filtered = sorted.filter(
    (a) =>
      (!category || a.category === category) &&
      (!needle || foldSearch(`${a.title} ${a.summary}`).includes(needle)),
  );

  // Bài nổi bật = bài mới nhất trong tập đã lọc; không lặp lại ở list dưới.
  const featured = filtered[0];
  const rest = filtered.slice(1);
  const visible = rest.slice(0, limit);
  const hasMore = rest.length > visible.length;

  const hrefFor = (patch: { category?: string; q?: string; limit?: number }) => {
    const next = { category, q, limit: limit > PAGE_SIZE ? limit : undefined, ...patch };
    const query = new URLSearchParams();
    if (next.category) query.set("category", next.category);
    if (next.q) query.set("q", next.q);
    if (next.limit !== undefined && next.limit > PAGE_SIZE) query.set("limit", String(next.limit));
    const s = query.toString();
    return withLocale(`/news${s ? `?${s}` : ""}`, loc);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "news.title"), url: localizedUrl(loc, "/resources/news") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "news.title") },
        ]}
      />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-3xl flex-col gap-2">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">
            {translate(loc, "news.title")}
          </h1>
          <p className="text-lg leading-7 text-neutral-500">{translate(loc, "news.subtitle")}</p>
        </div>
        <form
          method="get"
          action={withLocale("/resources/news", loc)}
          role="search"
          className="flex h-11 min-w-70 items-center gap-2 rounded-md border border-neutral-400 bg-white px-3.5"
        >
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <label htmlFor="news-q" className="sr-only">
            {translate(loc, "news.searchPlaceholder")}
          </label>
          <input
            id="news-q"
            type="search"
            name="q"
            defaultValue={q}
            placeholder={translate(loc, "news.searchPlaceholder")}
            className="min-w-0 flex-1 text-[15px] text-ink outline-none placeholder:text-neutral-500"
          />
          <button type="submit" className="shrink-0 text-sm font-bold text-brand hover:underline">
            {translate(loc, "search.title")}
          </button>
        </form>
      </div>

      <div role="group" aria-label={translate(loc, "news.filterCategory")} className="mt-8 flex flex-wrap gap-2">
        <Link
          href={hrefFor({ category: "", limit: undefined })}
          aria-pressed={category === ""}
          className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${
            category === "" ? "border-ink bg-ink text-white" : "border-border bg-white text-ink"
          }`}
        >
          {translate(loc, "news.filterAll")}
        </Link>
        {categories.map((c) => {
          const active = category === c;
          return (
            <Link
              key={c}
              href={hrefFor({ category: c, limit: undefined })}
              aria-pressed={active}
              className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${
                active ? "border-ink bg-ink text-white" : "border-border bg-white text-ink"
              }`}
            >
              {c}
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(loc, "news.empty")}</p>
          <p className="mt-3">
            <Link href={hrefFor({ category: "", q: "", limit: undefined })} className="text-sm font-bold text-brand hover:underline">
              {translate(loc, "news.filterAll")}
            </Link>
          </p>
        </div>
      ) : (
        <>
          {featured ? (
            <Link
              href={withLocale(`/news/${featured.slug}`, loc)}
              className="mt-8 flex flex-wrap items-center gap-8 text-ink no-underline"
            >
              <div className="flex min-w-80 flex-1 flex-col gap-3">
                <span className="text-[13px] leading-5 font-bold tracking-wide text-neutral-500 uppercase">
                  {translate(loc, "news.featured")}
                  {featured.publishedDate ? ` · ${formatDate(featured.publishedDate, loc)}` : ""}
                  {featured.category ? ` · ${featured.category}` : ""}
                </span>
                <span className="text-2xl leading-8 font-extrabold sm:text-3xl sm:leading-10">{featured.title}</span>
                {featured.summary ? (
                  <span className="text-base leading-6 text-neutral-500">{featured.summary}</span>
                ) : null}
                <span className="text-[15px] leading-6 font-bold text-brand">
                  {translate(loc, "news.readMore")} →
                </span>
              </div>
              <CmsCoverImage src={featured.coverUrl} alt={featured.title} variant="featured" priority />
            </Link>
          ) : null}

          <ul className="mt-8 list-none p-0">
            {visible.map((a) => (
              <li key={a.slug} className="border-t border-border">
                <Link
                  href={withLocale(`/news/${a.slug}`, loc)}
                  className="flex flex-wrap items-center gap-6 py-6 text-ink no-underline"
                >
                  <CmsCoverImage src={a.coverUrl} alt={a.title} variant="card" />
                  <span className="w-30 shrink-0 text-sm text-neutral-500 tabular-nums">
                    {formatDate(a.publishedDate, loc)}
                  </span>
                  <span className="flex min-w-80 flex-1 flex-col gap-1.5">
                    <span className="text-xl leading-7 font-bold">{a.title}</span>
                    {a.summary ? <span className="text-[15px] leading-6 text-neutral-500">{a.summary}</span> : null}
                  </span>
                  {a.category ? (
                    <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold">
                      {a.category}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <div className="mt-8 flex justify-center">
              <Link
                href={hrefFor({ limit: visible.length + PAGE_SIZE })}
                className="inline-flex h-12 items-center rounded-full border border-ink bg-white px-7 text-[15px] font-bold text-ink"
              >
                {translate(loc, "news.loadMore")}
              </Link>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
