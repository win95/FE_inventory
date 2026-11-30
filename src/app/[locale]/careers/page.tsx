import type { Metadata } from "next";
import Link from "next/link";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchJobs } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate, todayIso } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/careers",
    title: `${translate(loc, "jobs.title")} — AWING`,
    description: translate(loc, "jobs.subtitle"),
  });
}

const TYPE_LABEL: Record<string, DictKey> = {
  "full-time": "jobs.typeFullTime",
  contract: "jobs.typeContract",
  internship: "jobs.typeInternship",
};

export default async function CareersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const department = typeof sp.department === "string" ? sp.department : "";
  const location = typeof sp.location === "string" ? sp.location : "";

  const all = await fetchJobs(loc, "force-cache");
  const today = todayIso();
  const open = all.filter((j) => !j.deadline || j.deadline >= today);
  const departments = [...new Set(open.map((j) => j.department).filter(Boolean))].sort();
  const locations = [...new Set(open.map((j) => j.location).filter(Boolean))].sort();
  const filtered = open.filter((j) => (!department || j.department === department) && (!location || j.location === location));

  const hrefFor = (patch: Record<string, string>) => {
    const q = new URLSearchParams();
    const next = { department, location, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return withLocale(`/careers${s ? `?${s}` : ""}`, loc);
  };

  return (
    <PageShell title={translate(loc, "jobs.title")}>
      <p>{translate(loc, "jobs.subtitle")}</p>
      <p>
        {departments.map((v) => (
          <Link key={v} href={hrefFor({ department: v })}>
            {v}
          </Link>
        ))}
        {locations.map((v) => (
          <Link key={v} href={hrefFor({ location: v })}>
            {v}
          </Link>
        ))}
      </p>
      <EntityList
        items={filtered.map((j) => ({
          href: withLocale(`/careers/${j.slug}`, loc),
          label: j.title,
          meta: `${j.department} · ${j.location} · ${TYPE_LABEL[j.type] ? translate(loc, TYPE_LABEL[j.type]) : j.type} · ${formatDate(j.deadline, loc)}`,
        }))}
      />
    </PageShell>
  );
}