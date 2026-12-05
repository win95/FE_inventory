// Case study detail (template 16, Đợt 2 FE v1) — khung theo template:
// breadcrumb Resources / Case studies / {tên} + hero (badge AWING Network
// + ngành, H1, standfirst, meta + share, ảnh cover) + TOC + các section
// Situation / What they needed / Solution / Results + CTA + Related.
//
// SỰ THẬT VỀ MODEL (schema cms/src/api/case-study/.../schema.json, đã kiểm
// chứng): case-study CHỈ có cover, industry, market, metricLabel,
// metricValue (1 chỉ số duy nhất), seo, summary, title, slug — KHÔNG có
// body, KHÔNG có 3 số results, KHÔNG có cờ consent. Vì vậy hôm nay chỉ
// render được từ dữ liệu thật:
// - Hero: title + summary (standfirst) + industry + cover.
// - Results: đúng 1 thẻ số lớn (metricValue + metricLabel), không bịa thêm
//   2 số còn lại của template (không copy số mẫu 1.000.000 / 10.000 / $200.000).
// - TOC: chỉ liệt kê section thật sự render; hôm nay chỉ có Results nên
//   nav ẩn (ArticleToc trả null khi < 2 section) — tự hiện khi Strapi có
//   thêm field body cho Situation / What they needed / Solution.
// - "N min read": không có body nên không đo được thời gian đọc — meta chỉ
//   còn "Case study · Nguồn: AWING platform", không bịa số phút.
// - Related: cùng industry trước, rồi tới industry khác, tối đa 3.
// - CTA "Talk to us" → /contact (chưa có lead dialog riêng cho case study).
//
// CẦN THÊM Ở STRAPI (đề xuất, coordinator quyết — KHÔNG tự thêm model):
// - Body theo section: Situation (richtext), What they needed (danh sách
//   gạch đầu dòng, repeatable text), Solution (richtext) — hoặc 1 dynamic
//   zone blocks như product/solution.
// - Results: repeatable { metricLabel, metricValue } (tối đa 3) + đoạn kết
//   (richtext) thay cho 1 cặp metricLabel/metricValue hiện tại.
// - Objective (vd "App growth") cho badge thứ 3 ở hero + product liên quan
//   (relation tới product) để Related ưu tiên cùng product.
// - Consent (boolean) như customers/partners, nếu case study nêu tên khách.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import ArticleToc, { type TocSection } from "@/components/case-study/ArticleToc";
import RelatedCaseStudies from "@/components/case-study/RelatedCaseStudies";
import ShareButtons from "@/components/case-study/ShareButtons";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui";
import { formatMetric } from "@/lib/format";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { cmsImageSrc, fetchCaseStudies, fetchCaseStudyBySlug } from "@/lib/strapi";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchCaseStudyBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/case-studies/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/case-studies/${slug}`, title: `${item.title} — AWING`, description: item.summary ?? "" });
}

export default async function CaseStudyDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchCaseStudyBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  // URL cho next/image (/_next/image, same-origin — khớp CSP img-src 'self').
  const coverSrc = cmsImageSrc(item.coverUrl);

  // Related: cùng industry trước, rồi industry khác, tối đa 3 (seed hiện
  // có 3 case study, mỗi cái 1 ngành khác nhau nên thường rơi vào nhóm sau).
  const others = (await fetchCaseStudies(loc, "force-cache")).filter((c) => c.slug !== slug);
  const related = [
    ...others.filter((c) => c.industry !== "" && c.industry === item.industry),
    ...others.filter((c) => c.industry === "" || c.industry !== item.industry),
  ].slice(0, 3);

  const hasMetric = item.metricLabel !== "" && item.metricValue !== null;

  // TOC chỉ gồm section thật sự render. Hôm nay chỉ có Results (Situation /
  // What they needed / Solution chưa có field Strapi) nên ArticleToc ẩn nav.
  // Key caseStudy.situation / caseStudy.needs / caseStudy.solution đã có
  // trong dict — dùng khi Strapi có field cho các section.
  const sections: TocSection[] = [];
  if (hasMetric) {
    sections.push({
      id: "results",
      label: translate(loc, "caseStudy.results"),
    });
  }

  const pageUrl = localizedUrl(loc, `/case-studies/${slug}`);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: item.title,
            description: item.summary ?? "",
            author: { "@type": "Organization", name: "AWING" },
            publisher: { "@type": "Organization", name: "AWING" },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "res.title"), url: localizedUrl(loc, "/resources") },
              { name: translate(loc, "caseStudy.listTitle"), url: localizedUrl(loc, "/resources?type=case-study") },
              { name: item.title, url: pageUrl },
            ]),
          ),
        }}
      />

      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Breadcrumb
            items={[
              { label: translate(loc, "res.title"), href: withLocale("/resources", loc) },
              { label: translate(loc, "caseStudy.listTitle"), href: withLocale("/resources?type=case-study", loc) },
              { label: item.title },
            ]}
          />
          <div className="mt-6 flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[#eef4ff] px-2.5 py-1 text-xs font-bold text-[#0249da]">AWING Network</span>
              {item.industry ? (
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink">{item.industry}</span>
              ) : null}
              {/* Badge mục tiêu (vd "App growth") chưa có field Strapi — xem ghi chú đầu file. */}
            </div>
            <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{item.title}</h1>
            {item.summary ? <p className="text-lg leading-7 text-neutral-500">{item.summary}</p> : null}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-sm text-neutral-500">
                {translate(loc, "caseStudy.metaLine")}
              </span>
              <ShareButtons
                url={pageUrl}
                copyLabel={translate(loc, "share.copyLink")}
                copiedLabel={translate(loc, "share.copied")}
              />
            </div>
          </div>
        </div>
      </section>

      {coverSrc ? (
        <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
          <div className="relative aspect-[21/9] w-full overflow-hidden rounded-xl border border-border">
            <Image src={coverSrc} alt={item.title} fill sizes="100vw" className="object-cover" />
          </div>
        </div>
      ) : null}

      <section className="mx-auto flex max-w-7xl flex-wrap items-start gap-12 px-4 py-12 sm:px-6">
        {sections.length >= 2 && (
          <div className="w-full lg:w-56 lg:shrink-0">
            <ArticleToc
              sections={sections}
              title={translate(loc, "caseStudy.tocTitle")}
            />
          </div>
        )}
        <article className="flex min-w-0 flex-[999_1_560px] flex-col gap-10">
          {/* Situation / What they needed / Solution: chưa có field Strapi
              nên ẩn gọn — xem ghi chú đầu file về field cần thêm. */}
          {hasMetric && (
            <section id="results" className="flex scroll-mt-24 flex-col gap-4">
              <h2 className="text-2xl leading-9 font-extrabold text-ink">{translate(loc, "caseStudy.results")}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-white p-5">
                  <span className="block text-4xl leading-tight font-extrabold text-ink">
                    {formatMetric(item.metricValue as number, item.metricLabel, loc).display}
                  </span>
                  <span className="text-sm leading-5 text-neutral-500">
                    {formatMetric(item.metricValue as number, item.metricLabel, loc).label}
                  </span>
                </div>
              </div>
              {/* Đoạn kết của Results chưa có field — thêm cùng lúc với
                  repeatable metrics (xem ghi chú đầu file). */}
            </section>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface p-6">
            <span className="max-w-md text-[17px] leading-6 font-bold text-ink">
              {translate(loc, "caseStudy.ctaTitle")}
            </span>
            <Button href={withLocale("/about/contact", loc)} variant="primary" size="lg">
              {translate(loc, "caseStudy.ctaButton")}
            </Button>
          </div>
        </article>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <RelatedCaseStudies
          items={related}
          locale={loc}
          title={translate(loc, "caseStudy.relatedTitle")}
        />
      </div>
    </main>
  );
}
