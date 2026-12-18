// Resources hub (template 05, Đợt 2 FE v1) — KHUNG theo template, không nội dung.
//
// Layout theo template 05: breadcrumb + H1 + mô tả, featured report (báo cáo
// type=report mới nhất: nhãn FEATURED REPORT · INSIGHTS, mô tả, strip 3 số %,
// 2 nút Read the story / Download full report, ảnh bìa), tabs theo loại kèm
// đếm (đồng bộ URL ?type=), bộ lọc Industry / Product / Year (form GET),
// lưới item (ảnh bìa, kicker, tiêu đề, meta), phân trang ServerPagination.
//
// Dữ liệu: fetchResources (Strapi). Featured lấy thêm cover/file/stats block
// qua fetchReportRaw (strapiBySlug + deepPopulate blocks) — strip 3 số % chỉ
// hiện khi report nổi bật có block-stats; chưa có thì ẩn gọn, KHÔNG bịa số.
// Ảnh bìa lưới: fetchResources đã populate cover (Đợt 2) — có cover thì hiện
// ảnh, chưa có thì panel trung tính.
// Số mẫu trong template (81/86/71%, NielsenIQ 4.344 mẫu...) KHÔNG copy.
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ServerPagination from "@/components/ServerPagination";
import { cmsImageSrc, fetchResources } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { PRODUCTS } from "@/lib/products";
import { formatDate } from "@/lib/format";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { extractFirstStats, fetchReportRaw, reportCoverUrl, reportFileUrl, StatsStrip } from "@/components/resources/report-blocks";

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
// Màu kicker/vạch bìa theo loại (bảng màu template 05): report xanh lá,
// case-study xanh dương, paper xám.
const TYPE_COLOR: Record<string, { bar: string; text: string }> = {
  report: { bar: "#10AD5E", text: "#036735" },
  paper: { bar: "#8c8c8c", text: "#5B606B" },
  "case-study": { bar: "#0F57EE", text: "#0249da" },
};

function storyHref(slug: string, type: string, loc: Locale): string {
  return type === "report" ? withLocale(`/resources/report/${slug}`, loc) : withLocale(`/resources/${slug}`, loc);
}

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
  const product = typeof sp.product === "string" ? sp.product : "";
  const year = typeof sp.year === "string" ? sp.year : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  const all = await fetchResources(loc, 100, "publishedDate:desc", "force-cache");
  const industries = [...new Set(all.map((r) => r.industry).filter((x): x is string => Boolean(x)))].sort();
  const products = [...new Set(all.map((r) => r.productSlug).filter((x): x is string => Boolean(x)))].sort();
  const years = [...new Set(all.map((r) => (r.publishedDate ?? "").slice(0, 4)).filter(Boolean))].sort().reverse();

  const counts: Record<string, number> = { "": all.length };
  for (const t of Object.keys(TYPE_LABEL)) counts[t] = all.filter((r) => r.type === t).length;

  const filtered = all.filter(
    (r) =>
      (!type || r.type === type) &&
      (!industry || r.industry === industry) &&
      (!product || r.productSlug === product) &&
      (!year || (r.publishedDate ?? "").startsWith(year)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const items = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Featured = report mới nhất (toàn bộ, không theo bộ lọc — như template).
  const featured = all.find((r) => r.type === "report");
  const featuredRaw = featured ? await fetchReportRaw(loc, featured.slug) : null;
  const featuredStats = extractFirstStats(featuredRaw?.blocks);
  const featuredCover = reportCoverUrl(featuredRaw);
  // URL cho next/image (/_next/image, same-origin — khớp CSP img-src 'self').
  const featuredSrc = featuredCover ? cmsImageSrc(featuredCover.src) : null;
  const featuredFile = reportFileUrl(featuredRaw);

  const hrefFor = (patch: Record<string, string | undefined>, nextPage?: number) => {
    const q = new URLSearchParams();
    const next = { type, industry, product, year, ...(patch as Record<string, string>) };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    if (nextPage !== undefined && nextPage > 1) q.set("page", String(nextPage));
    const s = q.toString();
    return withLocale(`/resources${s ? `?${s}` : ""}`, loc);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "res.title"), url: localizedUrl(loc, "/resources") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "res.title") },
        ]}
      />

      <div className="mt-6 flex max-w-3xl flex-col gap-3">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">{translate(loc, "res.title")}</h1>
        <p className="text-lg leading-7 text-neutral-500">{translate(loc, "res.subtitle")}</p>
      </div>

      {featured ? (
        <section aria-label="Featured report" className="mt-8 flex flex-wrap items-center gap-8 rounded-xl bg-[#e5faea] p-6 sm:p-8">
          <div className="flex min-w-80 flex-1 flex-col gap-3">
            <span className="text-xs leading-4 font-bold tracking-[0.1em] text-[#036735] uppercase">
              {translate(loc, "res.featuredLabel")}
            </span>
            <h2 className="text-2xl leading-8 font-extrabold text-ink sm:text-3xl sm:leading-10">
              <Link href={storyHref(featured.slug, featured.type, loc)} className="text-ink no-underline hover:underline">
                {featured.title}
              </Link>
            </h2>
            {featured.summary ? <p className="text-base leading-6 text-ink">{featured.summary}</p> : null}
            {featured.publishedDate ? (
              <p className="text-sm leading-5 text-neutral-500">{formatDate(featured.publishedDate, loc)}</p>
            ) : null}
            {featuredStats ? <StatsStrip items={featuredStats} /> : null}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={storyHref(featured.slug, featured.type, loc)}
                className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-bold text-white"
              >
                {translate(loc, "res.readStory")}
              </Link>
              <Link
                href={featuredFile ?? `${storyHref(featured.slug, featured.type, loc)}#download`}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-ink bg-white px-6 text-[15px] font-bold text-ink"
              >
                {translate(loc, "res.downloadReport")}
              </Link>
            </div>
          </div>
          {featuredCover && featuredSrc ? (
            <div className="relative aspect-[4/3] w-full max-w-md shrink-0 overflow-hidden rounded-xl">
              <Image
                src={featuredSrc}
                alt={featuredCover.alt}
                fill
                sizes="(min-width: 768px) 28rem, 100vw"
                className="object-cover"
              />
            </div>
          ) : (
            <div aria-hidden="true" className="aspect-[4/3] w-full max-w-md shrink-0 rounded-xl border border-border bg-white" />
          )}
        </section>
      ) : (
        <div className="mt-8 rounded-xl border border-border bg-surface px-5 py-6 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(loc, "res.noFeatured")}</p>
        </div>
      )}

      <div className="mt-10 flex flex-col gap-4">
        <div role="tablist" aria-label={translate(loc, "res.filterType")} className="flex gap-1 overflow-x-auto border-b border-border">
          {[{ value: "", label: translate(loc, "res.filterAll") }, ...Object.entries(TYPE_LABEL).map(([v, k]) => ({ value: v, label: translate(loc, k) }))].map(
            (tab) => {
              const active = type === tab.value;
              return (
                <Link
                  key={tab.value || "all"}
                  href={hrefFor({ type: tab.value || undefined })}
                  role="tab"
                  aria-selected={active}
                  className={`inline-flex min-h-12 items-center gap-1.5 border-b-2 px-4 text-[15px] leading-5 font-semibold whitespace-nowrap ${
                    active ? "border-brand text-ink" : "border-transparent text-neutral-500"
                  }`}
                >
                  {tab.label} <span className="font-medium text-neutral-500">{counts[tab.value] ?? 0}</span>
                </Link>
              );
            },
          )}
        </div>

        <form method="get" action={withLocale("/resources", loc)} className="flex flex-wrap items-end gap-3">
          {type ? <input type="hidden" name="type" value={type} /> : null}
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            {translate(loc, "res.filterIndustry")}
            <select name="industry" defaultValue={industry} className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium">
              <option value="">{translate(loc, "res.filterAll")}</option>
              {industries.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            {translate(loc, "res.filterProduct")}
            <select name="product" defaultValue={product} className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium">
              <option value="">{translate(loc, "res.filterAll")}</option>
              {products.map((slug) => (
                <option key={slug} value={slug}>
                  {PRODUCTS.find((p) => p.slug === slug)?.name ?? slug}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            {translate(loc, "res.filterYear")}
            <select name="year" defaultValue={year} className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium">
              <option value="">{translate(loc, "res.filterAll")}</option>
              {years.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="inline-flex h-11 items-center rounded-full border border-ink bg-white px-5 text-sm font-bold text-ink">
            {translate(loc, "res.filterApply")}
          </button>
        </form>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(loc, "res.empty")}</p>
          <p className="mt-3">
            <Link href={hrefFor({ type: undefined, industry: undefined, product: undefined, year: undefined })} className="text-sm font-bold text-brand hover:underline">
              {translate(loc, "res.filterAll")}
            </Link>
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => {
            const color = TYPE_COLOR[r.type] ?? TYPE_COLOR.paper;
            const productName = PRODUCTS.find((p) => p.slug === r.productSlug)?.name;
            const coverSrc = cmsImageSrc(r.coverUrl);
            return (
              <Link key={r.slug} href={storyHref(r.slug, r.type, loc)} className="flex flex-col gap-2.5 text-ink no-underline">
                <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden rounded-xl border border-border bg-neutral-100">
                  <span aria-hidden="true" className="absolute top-0 right-0 left-0 h-1" style={{ backgroundColor: color.bar }} />
                  {coverSrc ? (
                    <Image
                      src={coverSrc}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-[13px] text-neutral-500">{translate(loc, TYPE_LABEL[r.type] ?? "res.typeReport")}</span>
                  )}
                </div>
                <span className="text-xs leading-4 font-bold tracking-[0.06em] uppercase" style={{ color: color.text }}>
                  {translate(loc, TYPE_LABEL[r.type] ?? "res.typeReport")}
                  {r.industry ? ` · ${r.industry}` : ""}
                </span>
                <span className="text-lg leading-[26px] font-bold">{r.title}</span>
                <span className="text-sm leading-5 text-neutral-500">
                  {formatDate(r.publishedDate, loc)}
                  {productName ? ` · ${productName}` : ""}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-10">
        <ServerPagination
          page={safePage}
          totalPages={totalPages}
          hrefFor={(p) => hrefFor({}, p)}
          prevLabel={translate(loc, "ui.prevPage")}
          nextLabel={translate(loc, "ui.nextPage")}
          ariaLabel={translate(loc, "ui.pagination")}
        />
      </div>
    </main>
  );
}
