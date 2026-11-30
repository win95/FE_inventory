import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { fetchFaqs } from "@/lib/strapi";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/faq",
    title: `${translate(loc, "faq.title")} — AWING`,
    description: translate(loc, "faq.subtitle"),
  });
}

export default async function FaqPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const all = await fetchFaqs(loc, "force-cache");

  return (
    <PageShell title={translate(loc, "faq.title")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: all.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer.split(/\n\s*\n/)[0] ?? "" },
            })),
          }),
        }}
      />
      <p>{translate(loc, "faq.subtitle")}</p>
      {all.length === 0 ? (
        <p>{translate(loc, "faq.empty")}</p>
      ) : (
        <dl>
          {all.map((f) => (
            <div key={f.question}>
              <dt>{f.question}</dt>
              <dd>{f.answer}</dd>
            </div>
          ))}
        </dl>
      )}
    </PageShell>
  );
}