import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { fetchPartners } from "@/lib/strapi";
import { translate, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/partners",
    title: `${translate(loc, "partners.title")} — AWING`,
    description: translate(loc, "partners.subtitle"),
  });
}

const GROUPS: { category: string; key: DictKey }[] = [
  { category: "venue", key: "partners.groupVenue" },
  { category: "strategic", key: "partners.groupStrategic" },
  { category: "investor", key: "partners.groupInvestor" },
];

export default async function PartnersPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const shown = (await fetchPartners(loc, "force-cache")).filter((p) => p.consent);

  return (
    <PageShell title={translate(loc, "partners.title")}>
      <p>{translate(loc, "partners.subtitle")}</p>
      {GROUPS.map((g) => {
        const items = shown.filter((p) => p.category === g.category);
        return (
          <section key={g.category}>
            <h2>{translate(loc, g.key)}</h2>
            {items.length === 0 ? (
              <p>{translate(loc, "partners.empty")}</p>
            ) : (
              <ul>
                {items.map((p) => (
                  <li key={p.slug}>
                    <strong>{p.name}</strong> — {p.description}
                    {p.website ? (
                      <>
                        {" "}
                        <a href={p.website} target="_blank" rel="noopener noreferrer">
                          {translate(loc, "partners.visitSite")}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </PageShell>
  );
}