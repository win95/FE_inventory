// About (template 06 Who is AWING, Đợt 3 FE v1).
//
// - Hero + badge theo template. Ảnh team CHỈ render khi CMS có ảnh —
//   chưa có fetchTeamMembers (ngoài phạm vi đợt này) nên hiện chưa có
//   ảnh, không dùng ảnh mẫu.
// - Dải số chỉ lấy từ fetchDataSnapshot (Strapi data-snapshot); trống
//   thì ẩn cả section, không bịa số, không copy số minh họa template.
// - Mô hình chia sẻ doanh thu 3 bên: khung 3 khối, tiêu đề + mô tả ngắn
//   qua i18n (copy theo template, không bịa nội dung chi tiết).
// - Timeline từ Strapi timeline-items (fetchTimeline, sort order → year);
//   rỗng thì hiện 1 dòng gọn, không vỡ layout.
// - "More about AWING" chỉ link các trang con đã có route.
// - "Talk to us": business@awing.vn · 0901 050 517 + link /contact;
//   khối văn phòng dùng lại ContactInfo.
import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import ContactInfo from "@/components/ContactInfo";
import { fetchDataSnapshot, fetchTimeline } from "@/lib/strapi";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { formatDate, formatNumber } from "@/lib/format";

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
  const [snapshot, timeline] = await Promise.all([
    fetchDataSnapshot(loc, "force-cache"),
    fetchTimeline(loc, "force-cache"),
  ]);
  const stats = snapshot?.metrics ?? [];
  const model = [
    {
      kicker: translate(loc, "about.modelVenueKicker"),
      title: translate(loc, "about.modelVenueTitle"),
      desc: translate(loc, "about.modelVenueDesc"),
    },
    {
      kicker: translate(loc, "about.modelUserKicker"),
      title: translate(loc, "about.modelUserTitle"),
      desc: translate(loc, "about.modelUserDesc"),
    },
    {
      kicker: translate(loc, "about.modelBrandKicker"),
      title: translate(loc, "about.modelBrandTitle"),
      desc: translate(loc, "about.modelBrandDesc"),
    },
  ];
  // Các trang con đã có route (Story là chính trang này).
  const moreLinks = [
    { href: "/about/leadership", title: translate(loc, "leadership.title"), desc: translate(loc, "leadership.subtitle") },
    { href: "/about/partners", title: translate(loc, "partners.title"), desc: translate(loc, "partners.subtitle") },
    { href: "/about/clients", title: translate(loc, "customers.title"), desc: translate(loc, "customers.subtitle") },
    { href: "/about/investors", title: translate(loc, "investors.title"), desc: translate(loc, "investors.subtitle") },
    { href: "/about/careers", title: translate(loc, "jobs.title"), desc: translate(loc, "jobs.subtitle") },
    { href: "/about/contact", title: translate(loc, "contactPage.title"), desc: translate(loc, "contactPage.subtitle") },
  ];

  return (
    <main className="site-container py-8">
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "about.heroTitle") },
        ]}
      />

      <div className="mt-6 flex max-w-3xl flex-col gap-5">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">
          {translate(loc, "about.heroTitle")}
        </h1>
        <p className="text-xl leading-8 text-ink">{translate(loc, "about.introLead")}</p>
        <p className="text-base leading-7 text-neutral-500">{translate(loc, "about.introBody")}</p>
        <span className="self-start rounded-full border border-border bg-surface px-4 py-2 text-sm leading-5 font-semibold text-ink">
          {translate(loc, "about.badge")}
        </span>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.statsTitle")}
        </h2>
        {snapshot?.snapshotDate ? (
          <p className="mt-2 text-sm text-neutral-500">
            {translate(loc, "about.statsUpdated", { date: formatDate(snapshot.snapshotDate, loc) })}
          </p>
        ) : (
          <p className="mt-2 text-sm text-neutral-500">{translate(loc, "about.statsPending")}</p>
        )}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.length > 0 ? (
            stats.map((m) => (
              <div key={m.id} className="flex flex-col gap-1 rounded-xl border border-border bg-white px-5 py-4">
                <span className="text-3xl font-extrabold tracking-tight text-ink">{formatNumber(m.value, loc)}</span>
                <span className="text-sm leading-6 text-neutral-500">{m.label || m.id}</span>
              </div>
            ))
          ) : (
            [1, 2, 3].map((n) => (
              <div key={n} className="flex flex-col gap-1 rounded-xl border border-border bg-white px-5 py-4">
                <span className="text-3xl font-extrabold tracking-tight text-neutral-400">
                  {translate(loc, "home.metricPending")}
                </span>
                <span className="text-sm leading-6 text-neutral-500">{translate(loc, "about.statsPending")}</span>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="max-w-3xl text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.modelTitle")}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {model.map((m) => (
            <div key={m.kicker} className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-6 py-5">
              <span className="text-xs leading-4 font-bold tracking-[0.1em] text-neutral-500">{m.kicker}</span>
              <span className="text-xl leading-7 font-extrabold text-ink">{m.title}</span>
              <span className="text-[15px] leading-6 text-neutral-500">{m.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.timelineTitle")}
        </h2>
        {timeline.length > 0 ? (
          <ol className="mt-6 grid grid-cols-1 gap-px border-t-2 border-ink sm:grid-cols-2 lg:grid-cols-3">
            {timeline.map((item) => (
              <li key={`${item.order}-${item.year}-${item.title}`} className="flex flex-col gap-2 py-5 pr-5">
                <span aria-hidden="true" className="h-3 w-3 rounded-full bg-brand" />
                <span className="text-2xl leading-8 font-extrabold text-ink">{item.year}</span>
                {item.market ? (
                  <span className="text-xs leading-4 font-bold tracking-[0.08em] text-neutral-500 uppercase">
                    {item.market}
                  </span>
                ) : null}
                <span className="text-base leading-6 font-bold text-ink">{item.title}</span>
                {item.description ? (
                  <span className="text-[15px] leading-6 text-neutral-500">{item.description}</span>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-base leading-7 text-neutral-500">{translate(loc, "about.timelineEmpty")}</p>
        )}
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.teamTitle")}
        </h2>
        <p className="mt-4 text-base leading-7 text-neutral-500">{translate(loc, "about.teamEmpty")}</p>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.moreTitle")}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moreLinks.map((link) => (
            <Link
              key={link.href}
              href={withLocale(link.href, loc)}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-5 hover:border-brand"
            >
              <span className="flex flex-col gap-1">
                <span className="text-lg leading-6 font-bold text-ink">{link.title}</span>
                <span className="text-sm leading-5 text-neutral-500">{link.desc}</span>
              </span>
              <span aria-hidden="true" className="text-xl text-neutral-500">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {translate(loc, "about.officesTitle")}
        </h2>
        <div className="mt-6">
          <ContactInfo />
        </div>
      </section>

      <section className="mt-16 rounded-2xl bg-ink px-6 py-10 text-white sm:px-10">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{translate(loc, "about.talkTitle")}</h2>
        <p className="mt-3 text-base leading-7 text-neutral-300">
          <a href="mailto:business@awing.vn" className="font-medium text-white hover:underline">
            business@awing.vn
          </a>
          {" · "}
          <a href="tel:+84901050517" className="font-medium text-white hover:underline">
            0901 050 517
          </a>
        </p>
        <Link
          href={withLocale("/about/contact", loc)}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-brand px-7 text-base font-bold text-white hover:bg-brand-dark"
        >
          {translate(loc, "about.talkCta")}
        </Link>
      </section>
    </main>
  );
}
