import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CvApplicationForm from "@/components/CvApplicationForm";
import RichText from "@/components/RichText";
import { PageShell } from "@/components/page-shell";
import { fetchJobBySlug } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate, todayIso } from "@/lib/format";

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

const TYPE_LABEL: Record<string, DictKey> = {
  "full-time": "jobs.typeFullTime",
  contract: "jobs.typeContract",
  internship: "jobs.typeInternship",
};

export default async function JobDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchJobBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const today = todayIso();
  const expired = Boolean(item.deadline) && item.deadline! < today;

  return (
    <PageShell title={item.title}>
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
      <p>
        {item.department} · {item.location} ·{" "}
        {TYPE_LABEL[item.type] ? translate(loc, TYPE_LABEL[item.type]) : item.type} · {formatDate(item.deadline, loc)}
      </p>
      <RichText text={item.description} />
      {item.requirements ? (
        <>
          <h2>{translate(loc, "jobs.requirementsTitle")}</h2>
          <RichText text={item.requirements} />
        </>
      ) : null}
      {expired ? <p>{translate(loc, "jobs.expired")}</p> : <CvApplicationForm slug={slug} />}
      <p>
        <a href={withLocale("/careers", loc)}>{translate(loc, "jobs.backToList")}</a>
      </p>
    </PageShell>
  );
}