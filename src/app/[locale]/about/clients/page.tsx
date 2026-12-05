import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { fetchCustomers } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/clients",
    title: `${translate(loc, "customers.title")} — AWING`,
    description: translate(loc, "customers.subtitle"),
  });
}

export default async function CustomersPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const shown = (await fetchCustomers(loc, "force-cache")).filter((c) => c.consent);

  return (
    <PageShell title={translate(loc, "customers.title")}>
      <p>{translate(loc, "customers.subtitle")}</p>
      {shown.length === 0 ? (
        <p>{translate(loc, "customers.empty")}</p>
      ) : (
        <>
          <ul>
            {shown.map((c) => (
              <li key={c.slug}>{c.name}</li>
            ))}
          </ul>
          <h2>{translate(loc, "customers.testimonialsTitle")}</h2>
          <ul>
            {shown.map((c) => (
              <li key={c.slug}>
                {c.testimonial} — {c.name} ({c.industry})
                {c.caseStudy?.slug ? (
                  <>
                    {" "}
                    <a href={withLocale(`/case-studies/${c.caseStudy.slug}`, loc)}>{c.caseStudy.title}</a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </PageShell>
  );
}