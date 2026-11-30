import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/terms",
    title: `${translate(loc, "legal.termsTitle")} — AWING`,
    description: translate(loc, "legal.termsP1"),
  });
}

export default async function TermsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const keys = ["legal.termsP1", "legal.termsP2", "legal.termsP3"] as const;
  return (
    <PageShell title={translate(loc, "legal.termsTitle")}>
      {keys.map((k) => (
        <p key={k}>{translate(loc, k)}</p>
      ))}
    </PageShell>
  );
}