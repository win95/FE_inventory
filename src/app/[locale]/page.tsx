import LeadForm from "@/components/LeadForm";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchArticles, fetchEvents, fetchHome, fetchProducts, fetchResources } from "@/lib/strapi";
import { fetchSnapshotServer } from "@/lib/data-server";
import { formatDate, formatNumber } from "@/lib/format";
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
    // FE 62 (R2-2): snapshot chuyển nguồn từ Strapi fetchDataSnapshot
    // sang GET /v1/snapshot (guest, no-store) — giữ nguyên layout/text,
    // chỉ đổi nguồn số (M1–M4 + nhãn từ API).
    fetchSnapshotServer(7),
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
        {snapshot ? (
          <>
            <li>
              {snapshot.labels.connections ?? translate(loc, "data.metric")}:{" "}
              {formatNumber(snapshot.connections, loc)}
            </li>
            <li>
              {snapshot.labels.venues ?? translate(loc, "data.metric")}:{" "}
              {formatNumber(snapshot.venues, loc)}
            </li>
            <li>
              {snapshot.labels.partners ?? translate(loc, "data.metric")}:{" "}
              {formatNumber(snapshot.partners, loc)}
            </li>
            <li>
              {translate(loc, "data.provincesCovered")}:{" "}
              {formatNumber(snapshot.provinces_covered, loc)}/34
            </li>
          </>
        ) : (
          <li>—</li>
        )}
      </ul>
      {snapshot ? (
        <p>
          {translate(loc, "home.snapshotUpdated", {
            date: formatDate(snapshot.asOf.updated_at ?? snapshot.asOf.date, loc),
          })}
        </p>
      ) : null}
      <h2>{translate(loc, "home.showcaseTitle")}</h2>
      <EntityList items={showcase} />
      <LeadForm source="home" />
    </PageShell>
  );
}