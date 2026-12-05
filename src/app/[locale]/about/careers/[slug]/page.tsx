// Job detail (template 22, Đợt 1B FE v1) — KHUNG.
//
// - Header: H1 + chip meta (phòng ban · địa điểm · loại hình · Apply by)
//   theo template 22; breadcrumb About › Careers › {title}.
// - About the role (key jobs.aboutTitle): đoạn đầu của description qua
//   RichText; các đoạn sau tách thành section "What you'll do"
//   (key jobs.dutiesTitle) — dữ liệu job không có trường riêng cho nhiệm
//   vụ nên tách theo đoạn trống; description 1 đoạn thì chỉ hiện About.
// - What you bring: requirements qua RichText (key jobs.requirementsTitle).
// - Benefits: field benefits (B1 FE v1) — repeatable component
//   shared.job-benefit-item trong Strapi, render dạng list; job chưa
//   có benefits thì section ẩn gọn, không vỡ layout.
// - Apply: dùng lại CvApplicationForm (aside, như form sidebar của
//   template 22). Wiring đã xác nhận, KHÔNG sửa form hay BE: applyJob
//   (src/lib/api.ts) POST multipart tới /api/jobs/{slug}/apply, khớp
//   route BE ~/workspace/be-inventory/app/routers/registrations.py:127
//   (name, email, phone, coverNote, consent, locale, file CV).
// - Giữ nguyên JSON-LD JobPosting + meta như trước. Job hết hạn: ẩn
//   form, hiện jobs.expired. Quirk đã biết (KHÔNG sửa): slug sai trả
//   HTTP 200 nhưng body là trang not-found (cơ chế notFound()).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CvApplicationForm from "@/components/CvApplicationForm";
import RichText from "@/components/RichText";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { fetchJobBySlug } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { getTodayIso } from "@/lib/now";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchJobBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/careers/${slug}`, title: "AWING", description: "" });
  return pageMetadata({
    locale: loc,
    path: `/careers/${slug}`,
    title: `${item.title} — AWING`,
    description: item.description.split(/\n\s*\n/)[0] ?? "",
  });
}

// Strapi cho phép type=part-time nhưng chưa có key jobs.typePartTime —
// job part-time (nếu có) hiện tên thô "part-time", xem báo cáo Đợt 1B.
const TYPE_LABEL: Record<string, DictKey> = {
  "full-time": "jobs.typeFullTime",
  contract: "jobs.typeContract",
  internship: "jobs.typeInternship",
};

const CHIP = "inline-flex items-center rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-ink";

export default async function JobDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchJobBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const today = await getTodayIso();
  const expired = Boolean(item.deadline) && item.deadline! < today;
  const typeLabel = TYPE_LABEL[item.type] ? translate(loc, TYPE_LABEL[item.type]) : item.type;
  // Description tách theo đoạn trống: đoạn đầu → About, các đoạn sau → Duties.
  const descParas = item.description ? item.description.split(/\n\s*\n/).filter((p) => p.trim() !== "") : [];
  const aboutText = descParas[0] ?? "";
  const dutiesText = descParas.slice(1).join("\n\n");

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "JobPosting",
            title: item.title,
            description: item.description,
            validThrough: item.deadline ?? undefined,
            employmentType: item.type === "full-time" ? "FULL_TIME" : item.type === "contract" ? "CONTRACTOR" : "INTERN",
            hiringOrganization: { "@type": "Organization", name: "AWING" },
            jobLocation: { "@type": "Place", address: item.location },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "about.title"), url: localizedUrl(loc, "/about") },
              { name: translate(loc, "jobs.title"), url: localizedUrl(loc, "/about/careers") },
              { name: item.title, url: localizedUrl(loc, `/careers/${slug}`) },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "about.title"), href: withLocale("/about", loc) },
          { label: translate(loc, "jobs.title"), href: withLocale("/about/careers", loc) },
          { label: item.title },
        ]}
      />

      <header className="mt-6 flex flex-col gap-3 border-b border-border pb-6">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{item.title}</h1>
        <div className="flex flex-wrap gap-2">
          {item.department ? <span className={CHIP}>{item.department}</span> : null}
          {item.location ? <span className={CHIP}>{item.location}</span> : null}
          {typeLabel ? <span className={CHIP}>{typeLabel}</span> : null}
          {item.deadline ? (
            <span className="inline-flex items-center rounded-full bg-[#fff7e6] px-3 py-1.5 text-sm font-semibold text-[#b45309]">
              {translate(loc, "jobs.applyBy")} {formatDate(item.deadline, loc)}
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-8 flex flex-wrap items-start gap-12">
        <article className="min-w-0 max-w-3xl flex-[999_1_560px] space-y-7 text-base leading-7 text-ink">
          {aboutText ? (
            <section>
              <h2 className="font-display text-2xl leading-8 font-extrabold text-ink">
                {translate(loc, "jobs.aboutTitle")}
              </h2>
              <div className="mt-2.5">
                <RichText text={aboutText} />
              </div>
            </section>
          ) : null}
          {dutiesText ? (
            <section>
              <h2 className="font-display text-2xl leading-8 font-extrabold text-ink">
                {translate(loc, "jobs.dutiesTitle")}
              </h2>
              <div className="mt-2.5">
                <RichText text={dutiesText} />
              </div>
            </section>
          ) : null}
          {item.requirements ? (
            <section>
              <h2 className="font-display text-2xl leading-8 font-extrabold text-ink">
                {translate(loc, "jobs.requirementsTitle")}
              </h2>
              <div className="mt-2.5">
                <RichText text={item.requirements} />
              </div>
            </section>
          ) : null}
          {item.benefits.length > 0 ? (
            <section>
              <h2 className="font-display text-2xl leading-8 font-extrabold text-ink">
                {translate(loc, "jobs.benefitsTitle")}
              </h2>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-6">
                {item.benefits.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </article>

        <aside className="min-w-80 flex-1">
          {expired ? (
            <p className="rounded-xl border border-border bg-surface p-6 text-[15px] leading-6 text-ink">
              {translate(loc, "jobs.expired")}
            </p>
          ) : (
            <CvApplicationForm slug={slug} />
          )}
        </aside>
      </div>

      <p className="mt-10">
        <a href={withLocale("/about/careers", loc)} className="text-sm font-bold text-brand hover:underline">
          {translate(loc, "jobs.backToList")}
        </a>
      </p>
    </main>
  );
}
