import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { fetchDataSnapshot, fetchHome } from "@/lib/strapi";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/investors",
    title: `${translate(loc, "investors.title")} — AWING`,
    description: translate(loc, "investors.subtitle"),
  });
}

export default async function InvestorsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const [home, snapshot] = await Promise.all([fetchHome(loc, "force-cache"), fetchDataSnapshot(loc, "force-cache")]);

  return (
    <PageShell title={translate(loc, "investors.title")}>
      <p>{translate(loc, "investors.subtitle")}</p>
      {home ? (
        <>
          <p>{home.heroTitle}</p>
          <p>{home.heroSubtitle}</p>
        </>
      ) : null}
      {snapshot && snapshot.metrics.length > 0 && (
        <ul>
          {snapshot.snapshotDate ? <li>{formatDate(snapshot.snapshotDate, loc)}</li> : null}
          {snapshot.metrics.map((m) => (
            <li key={m.id}>
              {m.label}: {m.value}
            </li>
          ))}
        </ul>
      )}
      <h2>{translate(loc, "investors.contactTitle")}</h2>
      <p>{translate(loc, "investors.contactBody")}</p>
      <a href="mailto:contact@awing.vn">contact@awing.vn</a>
    </PageShell>
  );
}