import LeadForm from "@/components/LeadForm";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchArticles, fetchDataSnapshot, fetchEvents, fetchHome, fetchProducts, fetchResources } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";

function byDateDesc(a: { date: string | null }, b: { date: string | null }) {
  return (b.date ?? "").localeCompare(a.date ?? "");
}

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const [home, products, snapshot, articles, resources, events] = await Promise.all([
    fetchHome(loc, "force-cache"),
    fetchProducts(loc, "force-cache"),
    fetchDataSnapshot(loc, "force-cache"),
    fetchArticles(loc, 3, "publishedDate:desc", "force-cache"),
    fetchResources(loc, 3, "publishedDate:desc", "force-cache"),
    fetchEvents(loc, 3, "startDate:desc", "force-cache"),
  ]);

  const showcase = [
    ...articles
      .slice()
      .sort((a, b) => byDateDesc({ date: a.publishedDate }, { date: b.publishedDate }))
      .map((a) => ({ href: withLocale(`/news/${a.slug}`, loc), label: a.title, meta: a.summary })),
    ...resources
      .slice()
      .sort((a, b) => byDateDesc({ date: a.publishedDate }, { date: b.publishedDate }))
      .map((r) => ({ href: withLocale(`/resources/${r.slug}`, loc), label: r.title, meta: r.summary })),
    ...events
      .slice()
      .sort((a, b) => byDateDesc({ date: a.startDate }, { date: b.startDate }))
      .map((e) => ({ href: withLocale(`/events/${e.slug}`, loc), label: e.title, meta: e.summary })),
  ];

  return (
    <PageShell title={home?.heroTitle ?? "AWING"}>
      {home?.heroSubtitle ? <p>{home.heroSubtitle}</p> : null}
      <h2>{translate(loc, "home.productsTitle")}</h2>
      <EntityList
        items={products.map((p) => ({
          href: withLocale(`/products/${p.slug}`, loc),
          label: p.name,
          meta: p.tagline,
        }))}
      />
      <h2>{translate(loc, "home.snapshotTitle")}</h2>
      <ul>
        {snapshot?.metrics.map((m) => (
          <li key={m.id}>
            {m.label}: {m.value}
          </li>
        )) ?? <li>—</li>}
      </ul>
      <h2>{translate(loc, "home.showcaseTitle")}</h2>
      <EntityList items={showcase} />
      <LeadForm source="home" />
    </PageShell>
  );
}