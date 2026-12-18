// Report story (template 15, Đợt 2 FE v1) — KHUNG theo template, không nội dung.
//
// Route mới /resources/report/{slug} (chỉ cho resource type=report; slug
// không tồn tại hoặc không phải report → notFound — quirk đã biết: slug sai
// trả HTTP 200 nhưng body là trang not-found, không sửa ở đợt này).
//
// Layout theo template 15: breadcrumb Resources / Reports; hero (eyebrow
// AWING INSIGHTS · REPORT {năm}, H1, giới thiệu, 3 CTA Start reading /
// Download by industry / Listen); CHAPTER 01 (đoạn mở + thanh số liệu);
// CHAPTER 02 interactive (chọn khung giờ → chi tiết moment + minh họa tĩnh);
// CHAPTER 03 (biểu đồ %); CHAPTER 04 (số liệu audience + interpretation
// guardrail); "Get the cut for your industry" (form nhận báo cáo theo
// ngành/khu vực qua email); Previous reports (archive theo năm).
//
// Dữ liệu: fetchResourceBySlug (title/summary/content/type) + fetchReportRaw
// (blocks DZ / cover / file — xem report-blocks.tsx). Chương nào chưa có
// block thì hiện empty state gọn, KHÔNG bịa số liệu, KHÔNG copy số mẫu
// template (NielsenIQ 4.344 mẫu, 81/86/71%...).
// - Audio tóm tắt 4 phút: schema resource chưa có field audio nên nút Listen
//   ẨN hẳn; khi nào thêm field audioSummary thì hiện lại (xem báo cáo cuối).
// - Lottie: KHÔNG thêm dep; minh họa moment là ảnh tĩnh (field image trong
//   block-moment-item, optional) hoặc panel trung tính.
// - Form download: KHUNG CHƯA NỐI BE (xem ReportCutForm) — chưa có endpoint
//   gửi bản report theo ngành qua email.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Breadcrumb from "@/components/ui/Breadcrumb";
import RichText from "@/components/RichText";
import { cmsImageSrc, fetchResourceBySlug, fetchResources } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { omitDuplicateLead } from "@/lib/omit-duplicate-lead";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import ChartBars from "@/components/resources/ChartBars";
import MomentPicker from "@/components/resources/MomentPicker";
import ReportCutForm from "@/components/resources/ReportCutForm";
import {
  ChapterEmpty,
  ChapterLabel,
  fetchReportRaw,
  parseReportBlocks,
  reportCoverUrl,
  reportFileUrl,
  StoryBlocks,
} from "@/components/resources/report-blocks";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchResourceBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item || item.type !== "report")
    return pageMetadata({ locale: loc, path: `/resources/report/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/resources/report/${slug}`, title: `${item.title} — AWING`, description: item.summary });
}

export default async function ReportStoryPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchResourceBySlug(loc, slug, "force-cache");
  if (!item || item.type !== "report") notFound();

  const raw = await fetchReportRaw(loc, slug);
  const blocks = parseReportBlocks(raw?.blocks);
  const cover = reportCoverUrl(raw);
  // URL cho next/image (/_next/image, same-origin — khớp CSP img-src 'self').
  const coverSrc = cover ? cmsImageSrc(cover.src) : null;
  const fileUrl = reportFileUrl(raw);
  const year = (item.publishedDate ?? "").slice(0, 4);

  const all = await fetchResources(loc, 100, "publishedDate:desc", "force-cache");
  const previous = all.filter((r) => r.type === "report" && r.slug !== slug);
  const industries = [...new Set(all.map((r) => r.industry).filter((x): x is string => Boolean(x)))].sort();
  const prevByYear = new Map<string, typeof previous>();
  for (const r of previous) {
    const y = (r.publishedDate ?? "").slice(0, 4) || "—";
    const list = prevByYear.get(y) ?? [];
    list.push(r);
    prevByYear.set(y, list);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: item.title,
            description: item.summary,
            datePublished: item.publishedDate ?? undefined,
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
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "res.title"), url: localizedUrl(loc, "/resources") },
              { name: translate(loc, "res.typeReport"), url: localizedUrl(loc, "/resources?type=report") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "res.title"), href: withLocale("/resources", loc) },
          { label: translate(loc, "res.typeReport") },
        ]}
      />

      <header className="mt-6 flex max-w-3xl flex-col gap-3">
        <p className="text-xs leading-5 font-bold tracking-[0.1em] text-neutral-500 uppercase">
          {translate(loc, "res.reportEyebrow", { year })}
        </p>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{item.title}</h1>
        {item.summary ? <p className="text-lg leading-7 text-neutral-500">{item.summary}</p> : null}
        <p className="text-sm leading-5 text-neutral-500">
          {formatDate(item.publishedDate, loc)}
          {item.industry ? ` · ${item.industry}` : ""}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="#chapter-01" className="inline-flex h-12 items-center rounded-full bg-ink px-6 text-[15px] font-bold text-white">
            {translate(loc, "res.reportStartReading")}
          </Link>
          <Link
            href="#download"
            className="inline-flex h-12 items-center rounded-full border border-ink bg-white px-6 text-[15px] font-bold text-ink"
          >
            {translate(loc, "res.reportDownloadByIndustry")}
          </Link>
          {/* Nút Listen ẩn: schema resource chưa có field audio cho bản tóm tắt 4 phút (xem báo cáo cuối Đợt 2). */}
        </div>
      </header>

      {cover && coverSrc ? (
        <figure className="mt-8 max-w-4xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl">
            <Image
              src={coverSrc}
              alt={cover.alt}
              fill
              sizes="(min-width: 1024px) 56rem, 100vw"
              className="object-cover"
            />
          </div>
        </figure>
      ) : null}

      <div className="mt-12 flex flex-col gap-14">
        <section id="chapter-01" aria-label={translate(loc, "res.reportChapter", { n: "01" })} className="flex scroll-mt-24 flex-col gap-4">
          <ChapterLabel n={1} locale={loc} />
          {blocks.intro.length > 0 ? (
            <StoryBlocks blocks={blocks.intro} />
          ) : item.content ? (
            <RichText text={omitDuplicateLead(item.content, item.summary)} />
          ) : (
            <ChapterEmpty locale={loc} hint="block Rich text / Stats" />
          )}
        </section>

        <section id="chapter-02" aria-label={translate(loc, "res.reportChapter", { n: "02" })} className="flex scroll-mt-24 flex-col gap-4">
          <ChapterLabel n={2} interactive locale={loc} />
          {blocks.moments ? (
            <>
              {blocks.moments.title ? <h2 className="text-2xl leading-8 font-bold text-ink">{blocks.moments.title}</h2> : null}
              <MomentPicker moments={blocks.moments.moments} />
            </>
          ) : (
            <ChapterEmpty locale={loc} hint="block Moments (danh sách moment: time / name / where / text)" />
          )}
        </section>

        <section id="chapter-03" aria-label={translate(loc, "res.reportChapter", { n: "03" })} className="flex scroll-mt-24 flex-col gap-4">
          <ChapterLabel n={3} locale={loc} />
          {blocks.chart ? (
            <>
              {blocks.chart.title ? <h2 className="text-2xl leading-8 font-bold text-ink">{blocks.chart.title}</h2> : null}
              <ChartBars bars={blocks.chart.bars} note={blocks.chart.note || undefined} />
            </>
          ) : (
            <ChapterEmpty locale={loc} hint="block Chart (danh sách label / percent)" />
          )}
        </section>

        <section id="chapter-04" aria-label={translate(loc, "res.reportChapter", { n: "04" })} className="flex scroll-mt-24 flex-col gap-4">
          <ChapterLabel n={4} locale={loc} />
          {blocks.tail.length > 0 ? (
            <>
              <StoryBlocks blocks={blocks.tail} />
              <p className="max-w-3xl rounded-lg border border-border bg-surface px-4 py-3 text-sm leading-6 text-neutral-500">
                {translate(loc, "res.reportGuardrail")}
              </p>
            </>
          ) : (
            <ChapterEmpty locale={loc} hint="block Stats / Rich text" />
          )}
        </section>

        <section id="download" aria-label="Download" className="flex scroll-mt-24 flex-col gap-4 rounded-xl border border-border bg-surface p-6 sm:p-8">
          <h2 className="text-2xl leading-8 font-bold text-ink">{translate(loc, "res.reportDownloadTitle")}</h2>
          {fileUrl ? (
            <p>
              <a href={fileUrl} className="text-[15px] font-bold text-brand hover:underline">
                {translate(loc, "res.downloadReport")}
              </a>
            </p>
          ) : null}
          <ReportCutForm industries={industries} reportTitle={item.title} />
        </section>

        {previous.length > 0 ? (
          <section aria-label={translate(loc, "res.reportPrevious")} className="flex flex-col gap-4">
            <h2 className="text-2xl leading-8 font-bold text-ink">{translate(loc, "res.reportPrevious")}</h2>
            {[...prevByYear.entries()].map(([y, list]) => (
              <div key={y}>
                <h3 className="text-lg leading-7 font-bold text-ink">{y}</h3>
                <ul className="mt-2 list-none p-0">
                  {list.map((r) => (
                    <li key={r.slug} className="border-t border-border">
                      <Link
                        href={withLocale(`/resources/report/${r.slug}`, loc)}
                        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 text-ink no-underline"
                      >
                        <span className="text-base leading-6 font-semibold hover:underline">{r.title}</span>
                        <span className="text-sm text-neutral-500">{formatDate(r.publishedDate, loc)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ) : null}
      </div>

      <p className="mt-12">
        <Link href={withLocale("/resources", loc)} className="text-[15px] font-bold text-brand hover:underline">
          ← {translate(loc, "res.backToList")}
        </Link>
      </p>
    </main>
  );
}
