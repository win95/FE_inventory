import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/cookies",
    title: `${translate(loc, "legal.cookiesTitle")} — AWING`,
    description: translate(loc, "legal.cookiesP1"),
  });
}

export default async function CookiesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const keys = ["legal.cookiesP1", "legal.cookiesP2", "legal.cookiesP3"] as const;
  return (
    <PageShell title={translate(loc, "legal.cookiesTitle")}>
      {keys.map((k) => (
        <p key={k}>{translate(loc, k)}</p>
      ))}
    </PageShell>
  );
}