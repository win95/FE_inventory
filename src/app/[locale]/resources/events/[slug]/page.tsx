// Event detail (template 20, Đợt 1B FE v1) — khung theo template:
// hero (badge mode + "Seats available" khi còn chỗ + H1 + mô tả + meta
// ngày/giờ/địa điểm + nút Register + Add to calendar) + Agenda +
// Speakers + Location + form đăng ký (sidebar). Section nào trống thì
// ẩn gọn, không placeholder giả.
//
// Lưu ý dữ liệu (không bịa):
// - Không có field loại sự kiện trong schema Strapi nên badge hero chỉ
//   có mode (OFFLINE/ONLINE/HYBRID), không có phần "WORKSHOP" của template.
// - Không có field sức chứa / số ghế đã đăng ký nên badge
//   "Seats available" hiện khi sự kiện còn mở đăng ký (upcoming), không
//   phải số ghế thật.
// - Location chỉ có địa chỉ dạng text: nút Get directions là link Google
//   Maps theo địa chỉ, không nhúng map thật.
// - Slug sai vẫn trả HTTP 200 với body là trang not-found (quirk có sẵn,
//   không sửa ở đợt này).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventRegistrationForm from "@/components/EventRegistrationForm";
import RichText from "@/components/RichText";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui";
import AddToCalendarButton from "./add-to-calendar-button";
import { fetchEventBySlug } from "@/lib/strapi";
import { omitDuplicateLead } from "@/lib/omit-duplicate-lead";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { getNowMs } from "@/lib/now";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchEventBySlug(loc, slug, "force-cache").catch(() => null);
  if (!item) return pageMetadata({ locale: loc, path: `/events/${slug}`, title: "AWING", description: "" });
  return pageMetadata({ locale: loc, path: `/events/${slug}`, title: `${item.title} — AWING`, description: item.summary });
}

const MODE_LABEL: Record<string, DictKey> = { online: "events.modeOnline", offline: "events.modeOffline", hybrid: "events.modeHybrid" };

// Giờ dạng 24h ("09:00") như template; ngày không hợp lệ thì chuỗi rỗng.
function formatTime(iso: string | null, loc: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(loc === "vi" ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

// Chữ cái đầu họ + tên cho avatar diễn giả (schema không có ảnh).
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default async function EventDetailPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const item = await fetchEventBySlug(loc, slug, "force-cache");
  if (!item) notFound();

  const start = item.startDate ? new Date(item.startDate).getTime() : 0;
  const end = item.endDate ? new Date(item.endDate).getTime() : start;
  const upcoming = end >= (await getNowMs());
  const modeLabel = item.mode && MODE_LABEL[item.mode] ? translate(loc, MODE_LABEL[item.mode]) : item.mode;
  const sameDay = item.startDate?.slice(0, 10) === item.endDate?.slice(0, 10);
  const tStart = formatTime(item.startDate, loc);
  const tEnd = formatTime(item.endDate, loc);
  const dateLine =
    item.endDate && !sameDay
      ? `${formatDate(item.startDate, loc)} — ${formatDate(item.endDate, loc)}`
      : `${formatDate(item.startDate, loc)}${tStart && tEnd ? ` · ${tStart}–${tEnd}` : tStart ? ` · ${tStart}` : ""}`;

  return (
    <main>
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "events.title"), url: localizedUrl(loc, "/resources/events") },
              { name: item.title, url: localizedUrl(loc, `/events/${slug}`) },
            ]),
          ),
        }}
      />

      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Breadcrumb
            items={[
              { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
              { label: translate(loc, "events.title"), href: withLocale("/resources/events", loc) },
              { label: item.title },
            ]}
          />
          <div className="mt-6 flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {modeLabel ? (
                <span className="rounded-full border border-border bg-white px-3 py-1 text-xs font-bold tracking-wide text-ink uppercase">
                  {modeLabel}
                </span>
              ) : null}
              {upcoming ? (
                <span className="rounded-full bg-[#ecfdf3] px-3 py-1 text-xs font-bold text-[#15803d]">
                  {translate(loc, "events.seatsAvailable")}
                </span>
              ) : null}
            </div>
            <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">{item.title}</h1>
            {item.summary ? <p className="text-lg leading-7 text-neutral-500">{item.summary}</p> : null}
            <ul className="flex flex-col gap-2.5 text-base leading-6 text-ink">
              <li>
                <span className="font-semibold">{translate(loc, "event.dateLabel")}: </span>
                {dateLine}
              </li>
              {item.location ? (
                <li>
                  <span className="font-semibold">{translate(loc, "event.locationLabel")}: </span>
                  {item.location}
                </li>
              ) : null}
            </ul>
            {upcoming ? (
              <div className="flex flex-wrap gap-3">
                <Button href="#register" variant="primary" size="lg">
                  {translate(loc, "event.registerSubmit")}
                </Button>
                {item.startDate ? (
                  <AddToCalendarButton slug={slug} title={item.title} startDate={item.startDate} endDate={item.endDate} />
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-wrap items-start gap-12 px-4 py-12 sm:px-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-10">
          {item.content ? <RichText text={omitDuplicateLead(item.content, item.summary)} /> : null}
          {item.agenda.length > 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="text-2xl leading-9 font-extrabold text-ink">{translate(loc, "event.agendaTitle")}</h2>
              <ol className="flex flex-col">
                {item.agenda.map((a, i) => (
                  <li key={i} className="flex gap-6 border-t border-border py-4 first:border-t-0 first:pt-0">
                    <span className="w-18 shrink-0 text-[15px] font-bold text-ink tabular-nums">{a.time}</span>
                    <span className="text-[17px] leading-6 font-bold text-ink">{a.title}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {item.speakers.length > 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="text-2xl leading-9 font-extrabold text-ink">{translate(loc, "event.speakersTitle")}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {item.speakers.map((sp, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl border border-border bg-white p-4">
                    <span
                      aria-hidden="true"
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface text-base font-bold text-ink"
                    >
                      {initials(sp.name)}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-bold text-ink">{sp.name}</span>
                      {[sp.role, sp.company].filter(Boolean).join(" · ") ? (
                        <span className="text-sm leading-5 text-neutral-500">
                          {[sp.role, sp.company].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {item.location ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-2xl leading-9 font-extrabold text-ink">{translate(loc, "event.locationLabel")}</h2>
              <p className="text-base leading-6 text-ink">{item.location}</p>
              <p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[15px] font-bold text-brand hover:underline"
                >
                  Google Maps →
                </a>
              </p>
            </div>
          ) : null}
        </div>

        <div id="register" className="flex-[1_1_340px] scroll-mt-6">
          {upcoming ? (
            <EventRegistrationForm slug={slug} title={item.title} startDate={item.startDate} endDate={item.endDate} />
          ) : (
            <div className="rounded-2xl border border-border bg-surface p-6">
              <p className="text-[15px] leading-6 text-ink">{translate(loc, "event.pastNote")}</p>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <a href={withLocale("/resources/events", loc)} className="text-sm font-bold text-brand hover:underline">
          {translate(loc, "events.backToList")}
        </a>
      </div>
    </main>
  );
}
