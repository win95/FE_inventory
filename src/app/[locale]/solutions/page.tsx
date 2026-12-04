// Solutions overview (template 02, Đợt 1 FE v1) — route mới.
//
// - List 26 solution từ IA catalog (src/lib/products.ts); mô tả ngắn
//   lấy từ Strapi qua fetchProducts (summary theo locale), Strapi trống
//   thì bỏ dòng mô tả, không bịa.
// - Filter KHUNG: chip Product + select Industry/Objective, đồng bộ lên
//   URL (?product=&industry=&objective=) theo pattern /resources.
//   industries[]/objectives[] trong catalog ĐANG TRỐNG (chưa chốt map —
//   tran 2026-12-02 22:06): mặc định All hiện đủ 26; chọn filter mà
//   không có solution nào khớp thì hiện empty state trung thực (chưa
//   phân loại, chờ BA chốt), không hiện "không tìm thấy" như thể hết dữ
//   liệu.
// - Ad format catalogue: tên format từ Strapi (fetchAdFormats), khung
//   điện thoại xem trước; Strapi trống thì hiện gọn, không vỡ layout.
import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { INDUSTRIES, OBJECTIVES, PRODUCTS, PRODUCT_HEX } from "@/lib/products";
import { fetchAdFormats, fetchProducts } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/solutions",
    title: `${translate(loc, "sol.title")} — AWING`,
    description: translate(loc, "sol.subtitle"),
  });
}

export default async function SolutionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const productFilter = typeof sp.product === "string" && PRODUCTS.some((p) => p.slug === sp.product) ? sp.product : "";
  const industryFilter =
    typeof sp.industry === "string" && (INDUSTRIES as readonly string[]).includes(sp.industry) ? sp.industry : "";
  const objectiveFilter =
    typeof sp.objective === "string" && (OBJECTIVES as readonly string[]).includes(sp.objective)
      ? sp.objective
      : "";

  // Strapi lỗi/trống → summaries rỗng, trang vẫn dựng từ IA catalog.
  const cmsProducts = await fetchProducts(loc, "force-cache").catch(() => []);
  const summaryBySlug = new Map<string, string>();
  for (const p of cmsProducts) {
    for (const s of p.solutions) if (s.summary) summaryBySlug.set(s.slug, s.summary);
  }
  const formats = await fetchAdFormats(loc, "force-cache").catch(() => []);

  const hrefFor = (patch: { product?: string; industry?: string; objective?: string }) => {
    const q = new URLSearchParams();
    const next = { product: productFilter, industry: industryFilter, objective: objectiveFilter, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return withLocale(`/solutions${s ? `?${s}` : ""}`, loc);
  };

  const rows = PRODUCTS.flatMap((product, pi) =>
    product.solutions.map((solution) => ({
      product,
      productIndex: pi,
      solution,
      summary: summaryBySlug.get(solution.slug) ?? "",
    })),
  );
  const filtered = rows.filter(
    (r) =>
      (!productFilter || r.product.slug === productFilter) &&
      (!industryFilter || r.solution.industries.includes(industryFilter as (typeof INDUSTRIES)[number])) &&
      (!objectiveFilter || r.solution.objectives.includes(objectiveFilter as (typeof OBJECTIVES)[number])),
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "sol.title"), url: localizedUrl(loc, "/solutions") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "sol.title") },
        ]}
      />
      <div className="mt-6 flex max-w-3xl flex-col gap-3">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">{translate(loc, "sol.title")}</h1>
        <p className="text-lg leading-7 text-neutral-500">{translate(loc, "sol.subtitle")}</p>
      </div>

      <div className="mt-8 flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
        <div role="group" aria-label={translate(loc, "sol.filterProduct")} className="flex flex-wrap gap-2">
          <Link
            href={hrefFor({ product: "" })}
            aria-pressed={productFilter === ""}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
              productFilter === "" ? "border-ink bg-neutral-200 text-ink" : "border-border bg-white text-ink"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-ink" aria-hidden="true" />
            {translate(loc, "sol.allProducts")}
          </Link>
          {PRODUCTS.map((product) => {
            const hex = PRODUCT_HEX[product.color];
            const active = productFilter === product.slug;
            return (
              <Link
                key={product.slug}
                href={hrefFor({ product: product.slug })}
                aria-pressed={active}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold"
                style={{
                  borderColor: active ? hex.base : "#e3e5ea",
                  backgroundColor: active ? hex.light : "#ffffff",
                  color: "#111318",
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: hex.base }} aria-hidden="true" />
                {product.name}
              </Link>
            );
          })}
        </div>
        <form method="get" action={withLocale("/solutions", loc)} className="flex flex-wrap items-end gap-4">
          {productFilter ? <input type="hidden" name="product" value={productFilter} /> : null}
          <div className="flex min-w-50 flex-1 flex-col gap-1.5">
            <label htmlFor="f-ind" className="text-sm font-semibold text-ink">
              {translate(loc, "sol.filterIndustry")}
            </label>
            <select
              id="f-ind"
              name="industry"
              defaultValue={industryFilter}
              className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
            >
              <option value="">{translate(loc, "sol.allIndustries")}</option>
              {INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-50 flex-1 flex-col gap-1.5">
            <label htmlFor="f-obj" className="text-sm font-semibold text-ink">
              {translate(loc, "sol.filterObjective")}
            </label>
            <select
              id="f-obj"
              name="objective"
              defaultValue={objectiveFilter}
              className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
            >
              <option value="">{translate(loc, "sol.allObjectives")}</option>
              {OBJECTIVES.map((obj) => (
                <option key={obj} value={obj}>
                  {obj}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="h-11 rounded-lg bg-brand px-5 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            {translate(loc, "sol.applyFilter")}
          </button>
          <span aria-live="polite" className="min-w-50 flex-1 text-right text-sm leading-11 text-neutral-500">
            {translate(loc, "sol.showing", { count: String(filtered.length) })}
          </span>
        </form>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold text-ink">{translate(loc, "sol.shortcuts")}</span>
        {INDUSTRIES.map((ind) => (
          <Link
            key={ind}
            href={hrefFor({ industry: ind })}
            className="inline-flex min-h-9 items-center rounded-full border border-border bg-white px-3.5 text-sm font-semibold text-ink"
          >
            {ind}
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(loc, "sol.emptyFilter")}</p>
          <p className="mt-3">
            <Link href={hrefFor({ product: "", industry: "", objective: "" })} className="text-sm font-bold text-brand hover:underline">
              {translate(loc, "sol.emptyFilterReset")}
            </Link>
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => {
            const hex = PRODUCT_HEX[r.product.color];
            const num = String(r.productIndex + 1).padStart(2, "0");
            return (
              <Link
                key={`${r.product.slug}/${r.solution.slug}`}
                href={withLocale(`/products/${r.product.slug}/${r.solution.slug}`, loc)}
                className="flex min-h-49 flex-col gap-2.5 rounded-xl border border-border border-t-4 bg-white px-5 pt-4 pb-4"
                style={{ borderTopColor: hex.base }}
              >
                <span className="text-xs leading-4 font-bold tracking-wide" style={{ color: hex.dark }}>
                  {num} · {r.product.name}
                </span>
                <span className="text-lg leading-6 font-extrabold text-ink">{r.solution.name}</span>
                {r.summary ? (
                  <span className="flex-1 text-sm leading-5 text-neutral-500">{r.summary}</span>
                ) : (
                  <span className="flex-1" aria-hidden="true" />
                )}
                <span className="text-xs leading-4 text-neutral-500">
                  {r.solution.industries.length > 0
                    ? r.solution.industries.join(" · ")
                    : translate(loc, "sol.notClassified")}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <section className="mt-10 flex flex-wrap gap-10 rounded-xl bg-[#ffefed] p-10">
        <div className="flex min-w-80 flex-1 flex-col gap-3">
          <h2 className="text-3xl leading-10 font-extrabold text-ink">{translate(loc, "sol.adFormatTitle")}</h2>
          <p className="text-base leading-6 text-neutral-500">{translate(loc, "sol.adFormatDesc")}</p>
          {formats.length > 0 ? (
            <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {formats.map((f) => (
                <li
                  key={f.slug}
                  className="rounded-md border border-[#f6c4b6] bg-white px-3.5 py-3 text-sm leading-5 font-semibold text-ink"
                >
                  {f.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm leading-5 text-neutral-500">{translate(loc, "adfmt.empty")}</p>
          )}
        </div>
        <div className="flex flex-none justify-center">
          <div className="flex h-120 w-60 flex-col overflow-hidden rounded-4xl border-[10px] border-ink bg-white">
            <div className="m-3 flex flex-1 items-center justify-center rounded-xl bg-neutral-100 p-4 text-center text-[13px] leading-[18px] text-neutral-500">
              {formats[0]
                ? `${formats[0].name}${formats[0].description ? ` — ${formats[0].description}` : ""}`
                : translate(loc, "sol.adFormatPreview")}
            </div>
            <div className="mx-3 mb-4 flex h-11 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {translate(loc, "sol.connectWifi")}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
