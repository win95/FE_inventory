import type { Metadata } from "next";
import Link from "next/link";
import { EntityList, PageShell } from "@/components/page-shell";
import { fetchEvents } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate, nowMs } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/events",
    title: `${translate(loc, "events.title")} — AWING`,
    description: translate(loc, "events.subtitle"),
  });
}

export default async function EventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" && sp.tab === "past" ? "past" : "upcoming";
  const mode = typeof sp.mode === "string" ? sp.mode : "";

  const all = await fetchEvents(loc, 100, undefined, "force-cache");
  const now = nowMs();
  const filtered = all
    .filter((e) => {
      const start = e.startDate ? new Date(e.startDate).getTime() : 0;
      return tab === "upcoming" ? start >= now : start < now;
    })
    .filter((e) => !mode || e.mode === mode)
    .sort((a, b) => {
      const da = a.startDate ? new Date(a.startDate).getTime() : 0;
      const db = b.startDate ? new Date(b.startDate).getTime() : 0;
      return tab === "upcoming" ? da - db : db - da;
    });

  const hrefFor = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ tab, ...(mode ? { mode } : {}), ...patch });
    for (const [k, v] of Object.entries(patch)) if (!v) q.delete(k);
    const s = q.toString();
    return withLocale(`/events${s ? `?${s}` : ""}`, loc);
  };

  return (
    <PageShell title={translate(loc, "events.title")}>
      <p>{translate(loc, "events.subtitle")}</p>
      <p>
        <Link href={hrefFor({ tab: "upcoming" })}>{translate(loc, "events.tabUpcoming")}</Link> |{" "}
        <Link href={hrefFor({ tab: "past" })}>{translate(loc, "events.tabPast")}</Link>
      </p>
      <EntityList
        items={filtered.map((e) => ({
          href: withLocale(`/events/${e.slug}`, loc),
          label: e.title,
          meta: formatDate(e.startDate, loc),
        }))}
      />
    </PageShell>
  );
}