import type { Metadata } from "next";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchAdFormats } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/ad-formats",
    title: loc === "en" ? "Ad formats — AWING" : "Định dạng quảng cáo — AWING",
    description: translate(loc, "adfmt.subtitle"),
  });
}

export default async function AdFormatsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const formats = await fetchAdFormats(loc, "force-cache");

  return (
    <PageShell title={translate(loc, "adfmt.title")}>
      <p>{translate(loc, "adfmt.subtitle")}</p>
      <EntityList
        items={formats.map((f) => ({
          href: withLocale("/ad-formats", loc),
          label: f.name,
          meta: f.description,
        }))}
      />
    </PageShell>
  );
}