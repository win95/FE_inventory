// Solution detail (template 11, Đợt 1 FE v1) — 6 section:
// Hero → The problem / How it works (block Strapi) → Formats and specs
// (AdFormat catalogue) → Related → Share one brief (lead, #lead).
//
// - Render từ Strapi blocks qua BlocksBare; block hero/stats/lead-form
//   được tách ra: hero do trang tự dựng, stats lên hero (chỉ khi Strapi
//   có số thật), lead-form chỉ render 1 lần ở section cuối (#lead).
// - KHI SOLUTION CHƯA CÓ BLOCK (thường gặp — nội dung để trống cho
//   admin): hiện tên + summary từ IA catalog (fallback khi Strapi không
//   trả về solution hoặc blocks trống), siblings + related case studies
//   vẫn hiện, section chưa có nội dung thì ẨN, không placeholder giả.
// - Không bịa: meta buying-unit/best-for không có trường dữ liệu nên
//   không hiện; case study chỉ lấy từ fetchCaseStudies (thật).
// - Trang không 500 khi Strapi trống: mọi fetch đều catch → rỗng.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BlocksBare from "@/components/blocks-bare";
import LeadForm from "@/components/LeadForm";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { PRODUCTS, PRODUCT_HEX } from "@/lib/products";
import {
  applyBlockTitles,
  fetchAdFormats,
  fetchCaseStudies,
  fetchSolutionBySlug,
  fetchSolutionsByProduct,
} from "@/lib/strapi";
import type { CmsSolution } from "@/lib/types";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { omitDuplicateLeadFromBlocks } from "@/lib/omit-duplicate-lead";

async function resolveSolution(
  loc: Locale,
  productSlug: string,
  solutionSlug: string,
): Promise<{ sol: CmsSolution; productIndex: number } | null> {
  const cms = await fetchSolutionBySlug(loc, solutionSlug, "force-cache").catch(() => null);
  const productIndex = PRODUCTS.findIndex((p) => p.slug === productSlug);
  if (productIndex < 0) return null;
  if (cms && cms.productSlug === productSlug) return { sol: cms, productIndex };
  // Fallback IA catalog khi Strapi trống/lỗi hoặc chưa có solution này.
  const catalogSolution = PRODUCTS[productIndex].solutions.find((s) => s.slug === solutionSlug);
  if (!catalogSolution) return null;
  return {
    sol: {
      name: cms?.name || catalogSolution.name,
      slug: catalogSolution.slug,
      summary: cms?.summary ?? "",
      productSlug,
      productName: PRODUCTS[productIndex].name,
      blocks: cms?.blocks ?? [],
    },
    productIndex,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; product: string; solution: string }>;
}): Promise<Metadata> {
  const { locale, product, solution } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const resolved = await resolveSolution(loc, product, solution);
  if (!resolved) {
    return pageMetadata({ locale: loc, path: `/products/${product}/${solution}`, title: "AWING", description: "" });
  }
  const { sol } = resolved;
  return pageMetadata({
    locale: loc,
    path: `/products/${product}/${solution}`,
    title: `${sol.name} — ${sol.productName} — AWING`,
    description: sol.summary,
  });
}

export default async function SolutionDetailPage({
  params,
}: {
  params: Promise<{ locale: Locale; product: string; solution: string }>;
}) {
  const { locale, product: productSlug, solution: solutionSlug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const resolved = await resolveSolution(loc, productSlug, solutionSlug);
  if (!resolved) notFound();
  const { sol, productIndex } = resolved;
  const product = PRODUCTS[productIndex];
  const hex = PRODUCT_HEX[product.color];
  const productNum = String(productIndex + 1).padStart(2, "0");

  const [cmsSiblings, caseStudies, formats] = await Promise.all([
    fetchSolutionsByProduct(loc, productSlug, "force-cache").catch(() => []),
    fetchCaseStudies(loc, "force-cache").catch(() => []),
    fetchAdFormats(loc, "force-cache").catch(() => []),
  ]);
  // Siblings: Strapi trước, thiếu thì lấy từ IA catalog (không bịa tên).
  const siblings =
    cmsSiblings.length > 0
      ? cmsSiblings.filter((s) => s.slug !== sol.slug)
      : product.solutions
          .filter((s) => s.slug !== sol.slug)
          .map((s) => ({ name: s.name, slug: s.slug, summary: "", productSlug, productName: product.name }));
  const solutionFormats = formats.filter((f) => f.solutionSlug === solutionSlug);

  // Tách block: hero/stats/lead-form do trang tự xử lý, còn lại render giữa.
  const statsBlock = sol.blocks.find((b) => b.type === "stats");
  const heroStats = statsBlock && statsBlock.type === "stats" ? statsBlock.items.slice(0, 2) : [];
  const middleBlocks = omitDuplicateLeadFromBlocks(
    applyBlockTitles(
      sol.blocks.filter((b) => b.type !== "hero" && b.type !== "stats" && b.type !== "lead-form"),
      {
        opportunity: translate(loc, "sol.problem"),
        howToPlan: translate(loc, "sol.howItWorks"),
        showcase: translate(loc, "prod.showcase"),
      },
    ),
    sol.summary,
  );
  const hasHowItWorks = middleBlocks.some((b) => b.type === "how-to-plan");

  // Related: tối đa 3 thẻ — case study thật trước, rồi solution cùng product.
  const related: { kind: string; href: string; label: string; meta: string }[] = [
    ...caseStudies.slice(0, 3).map((cs) => ({
      kind: translate(loc, "prod.relatedCaseStudies"),
      href: withLocale(`/case-studies/${cs.slug}`, loc),
      label: cs.title,
      meta: cs.summary ?? "",
    })),
  ];
  for (const s of siblings) {
    if (related.length >= 3) break;
    related.push({
      kind: translate(loc, "prod.solutions"),
      href: withLocale(`/products/${productSlug}/${s.slug}`, loc),
      label: s.name,
      meta: s.summary ?? "",
    });
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="mt-6 text-4xl leading-tight font-extrabold tracking-tight text-ink">{sol.name}</h1>
      <div className="mt-6 max-w-3xl space-y-4 text-base leading-7 text-ink [&_a]:font-semibold [&_a]:text-brand [&_a]:hover:underline [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-extrabold [&_section]:mt-8 [&_table]:w-full [&_table]:text-left [&_th]:py-2 [&_td]:py-2">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "prod.listTitle"), url: localizedUrl(loc, "/products") },
              { name: sol.productName, url: localizedUrl(loc, `/products/${productSlug}`) },
              { name: sol.name, url: localizedUrl(loc, `/products/${productSlug}/${sol.slug}`) },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "sol.title"), href: withLocale("/solutions", loc) },
          { label: sol.productName, href: withLocale(`/products/${productSlug}`, loc) },
          { label: sol.name },
        ]}
      />

      {/* 1. Hero */}
      <p className="text-xs font-bold tracking-wide" style={{ color: hex.dark }}>
        {productNum} · {product.goal}
      </p>
      {sol.summary ? <p>{sol.summary}</p> : null}
      <p>
        <a href="#lead">{translate(loc, "sol.planCta", { solution: sol.name })}</a>
        {hasHowItWorks ? (
          <>
            {" · "}
            <a href="#how-it-works">{translate(loc, "sol.seeHow")}</a>
          </>
        ) : null}
      </p>
      {heroStats.length > 0 ? (
        <ul>
          {heroStats.map((item) => (
            <li key={item.label}>
              <strong>{item.value}</strong> — {item.label}
            </li>
          ))}
        </ul>
      ) : null}

      {/* 2–3. The problem / How it works — block Strapi (ẩn khi trống). */}
      {middleBlocks.length > 0 ? (
        <div id={hasHowItWorks ? "how-it-works" : undefined}>
          <BlocksBare blocks={middleBlocks} />
        </div>
      ) : null}

      {/* 4. Formats and specs — chỉ khi có AdFormat thật nối với solution. */}
      {solutionFormats.length > 0 ? (
        <section>
          <h2>{translate(loc, "sol.formatsSpecs")}</h2>
          <table>
            <thead>
              <tr>
                <th>{translate(loc, "sol.formatName")}</th>
                <th>{translate(loc, "sol.formatDesc")}</th>
                <th>{translate(loc, "sol.formatDuration")}</th>
                <th>{translate(loc, "sol.formatMetric")}</th>
              </tr>
            </thead>
            <tbody>
              {solutionFormats.map((f) => (
                <tr key={f.slug}>
                  <td>{f.name}</td>
                  <td>{f.description || "—"}</td>
                  <td>
                    {f.durationSeconds !== null
                      ? translate(loc, "adfmt.duration", { n: String(f.durationSeconds) })
                      : "—"}
                  </td>
                  <td>{f.metricLabel ? `${f.metricLabel}${f.metricValue !== null ? `: ${f.metricValue}` : ""}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{translate(loc, "sol.formatsNote")}</p>
        </section>
      ) : null}

      {/* 5. Related — chỉ khi có case study thật hoặc solution cùng product. */}
      {related.length > 0 || siblings.length > 0 ? (
        <section>
          <h2>{translate(loc, "sol.related")}</h2>
          <p>
            <Link href={withLocale(`/products/${productSlug}`, loc)}>
              {translate(loc, "sol.allProductSolutions", { product: sol.productName })}
            </Link>
          </p>
          <ul>
            {related.map((r) => (
              <li key={r.href}>
                <span>{r.kind} — </span>
                <Link href={r.href}>{r.label}</Link>
                {r.meta ? ` — ${r.meta}` : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 6. Share one brief (lead). */}
      <section id="lead">
        <h2>{translate(loc, "sol.shareBrief")}</h2>
        <p>{translate(loc, "sol.shareBriefDesc")}</p>
        <LeadForm source="solution-detail" />
      </section>
      </div>
    </main>
  );
}
