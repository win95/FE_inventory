import type { Metadata } from "next";
import ContactInfo from "@/components/ContactInfo";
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
    path: "/about",
    title: `${translate(loc, "about.title")} — AWING`,
    description: translate(loc, "about.subtitle"),
  });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const [home, snapshot] = await Promise.all([fetchHome(loc, "force-cache"), fetchDataSnapshot(loc, "force-cache")]);

  return (
    <PageShell title={translate(loc, "about.title")}>
      <p>{translate(loc, "about.subtitle")}</p>
      {home ? (
        <>
          <h2>{translate(loc, "about.positioningTitle")}</h2>
          <p>{home.heroTitle}</p>
          <p>{home.heroSubtitle}</p>
        </>
      ) : null}
      {snapshot && snapshot.metrics.length > 0 && (
        <>
          <h2>{translate(loc, "about.statsTitle")}</h2>
          {snapshot.snapshotDate ? <p>{formatDate(snapshot.snapshotDate, loc)}</p> : null}
          <ul>
            {snapshot.metrics.map((m) => (
              <li key={m.id}>
                {m.label}: {m.value}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>{translate(loc, "about.timelineTitle")}</h2>
      <p>{translate(loc, "about.timelineEmpty")}</p>
      <h2>{translate(loc, "about.teamTitle")}</h2>
      <p>{translate(loc, "about.teamEmpty")}</p>
      <h2>{translate(loc, "about.officesTitle")}</h2>
      <ContactInfo />
    </PageShell>
  );
}