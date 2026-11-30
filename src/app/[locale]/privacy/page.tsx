import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/privacy",
    title: `${translate(loc, "legal.privacyTitle")} — AWING`,
    description: translate(loc, "legal.privacyP1"),
  });
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const keys = ["legal.privacyP1", "legal.privacyP2", "legal.privacyP3"] as const;
  return (
    <PageShell title={translate(loc, "legal.privacyTitle")}>
      {keys.map((k) => (
        <p key={k}>{translate(loc, k)}</p>
      ))}
    </PageShell>
  );
}