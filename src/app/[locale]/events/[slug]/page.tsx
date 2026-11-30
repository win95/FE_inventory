import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventRegistrationForm from "@/components/EventRegistrationForm";
import RichText from "@/components/RichText";
import { PageShell } from "@/components/page-shell";
import { fetchEventBySlug } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate, nowMs } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchEventBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/events/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/events/${slug}`, title: `${item.title} — AWING`, description: item.summary });
}

const MODE_LABEL: Record<string, DictKey> = { online: "events.modeOnline", offline: "events.modeOffline", hybrid: "events.modeHybrid" };

export default async function EventDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchEventBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const start = item.startDate ? new Date(item.startDate).getTime() : 0;
  const end = item.endDate ? new Date(item.endDate).getTime() : start;
  const upcoming = end >= nowMs();
  const modeLabel = item.mode && MODE_LABEL[item.mode] ? translate(loc, MODE_LABEL[item.mode]) : item.mode;

  return (
    <PageShell title={item.title}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Event",
            name: item.title,
            description: item.summary,
            startDate: item.startDate ?? undefined,
            endDate: item.endDate ?? undefined,
            ...(upcoming ? { eventStatus: "https://schema.org/EventScheduled" } : {}),
            eventAttendanceMode:
              item.mode === "online"
                ? "https://schema.org/OnlineEventAttendanceMode"
                : item.mode === "hybrid"
                  ? "https://schema.org/MixedEventAttendanceMode"
                  : "https://schema.org/OfflineEventAttendanceMode",
            location: item.location ? { "@type": "Place", name: item.location } : undefined,
            organizer: { "@type": "Organization", name: "AWING" },
          }),
        }}
      />
      <p>{[modeLabel, item.location].filter(Boolean).join(" · ")}</p>
      <p>
        {formatDate(item.startDate, loc)}
        {item.endDate && item.endDate.slice(0, 10) !== item.startDate?.slice(0, 10)
          ? ` — ${formatDate(item.endDate, loc)}`
          : ""}
      </p>
      <RichText text={item.content} />
      {item.agenda.length > 0 && (
        <ol>
          {item.agenda.map((a, i) => (
            <li key={i}>
              {a.time}: {a.title}
            </li>
          ))}
        </ol>
      )}
      {item.speakers.length > 0 && (
        <ul>
          {item.speakers.map((sp, i) => (
            <li key={i}>
              {sp.name} — {[sp.role, sp.company].filter(Boolean).join(" · ")}
            </li>
          ))}
        </ul>
      )}
      {upcoming ? (
        <EventRegistrationForm slug={slug} title={item.title} startDate={item.startDate} endDate={item.endDate} />
      ) : (
        <p>{translate(loc, "event.pastNote")}</p>
      )}
      <p>
        <a href={withLocale("/events", loc)}>{translate(loc, "events.backToList")}</a>
      </p>
    </PageShell>
  );
}