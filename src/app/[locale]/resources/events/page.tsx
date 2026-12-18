// Events list (template 19, Đợt 1B FE v1) — khung theo template:
// breadcrumb + H1 + tab Upcoming/Past + filter mode/market đồng bộ URL
// (?tab=&mode=&market=) + cards (badge ngày tháng + mode/market + tiêu đề +
// mô tả ngắn + CTA). Phân tách upcoming/past theo ngày bắt đầu.
import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui";
import { fetchEvents } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { getNowMs } from "@/lib/now";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/resources/events",
    title: `${translate(loc, "events.title")} — AWING`,
    description: translate(loc, "events.subtitle"),
  });
}

const MODES = ["online", "offline", "hybrid"] as const;
const MARKETS = ["vn", "id"] as const;
const MODE_LABEL: Record<string, DictKey> = { online: "events.modeOnline", offline: "events.modeOffline", hybrid: "events.modeHybrid" };
const MARKET_LABEL: Record<string, DictKey> = { vn: "events.marketVietnam", id: "events.marketIndonesia" };

// Tháng ngắn cho badge ngày (vi: "thg 12", en: "Dec") + ngày trong tháng.
function badgeMonth(iso: string | null, loc: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(loc === "vi" ? "vi-VN" : "en-US", { month: "short" }).format(d);
}

function badgeDay(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return String(d.getDate());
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
  const mode = typeof sp.mode === "string" && (MODES as readonly string[]).includes(sp.mode) ? sp.mode : "";
  const market = typeof sp.market === "string" && (MARKETS as readonly string[]).includes(sp.market) ? sp.market : "";

  // Strapi lỗi/trống → danh sách rỗng, trang vẫn dựng khung + empty state.
  const all = await fetchEvents(loc, 100, undefined, "force-cache").catch(() => []);
  const now = await getNowMs();
  const filtered = all
    .filter((e) => {
      const start = e.startDate ? new Date(e.startDate).getTime() : 0;
      return tab === "upcoming" ? start >= now : start < now;
    })
    .filter((e) => !mode || e.mode === mode)
    .filter((e) => !market || e.market === market)
    .sort((a, b) => {
      const da = a.startDate ? new Date(a.startDate).getTime() : 0;
      const db = b.startDate ? new Date(b.startDate).getTime() : 0;
      return tab === "upcoming" ? da - db : db - da;
    });

  const hrefFor = (patch: { tab?: string; mode?: string; market?: string }) => {
    const next = { tab, mode, market, ...patch };
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const s = q.toString();
    return withLocale(`/events${s ? `?${s}` : ""}`, loc);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "footer.home"), url: localizedUrl(loc, "/") },
              { name: translate(loc, "events.title"), url: localizedUrl(loc, "/resources/events") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "events.title") },
        ]}
      />
      <div className="mt-6 flex max-w-3xl flex-col gap-2">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">{translate(loc, "events.title")}</h1>
        <p className="text-lg leading-7 text-neutral-500">{translate(loc, "events.subtitle")}</p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <div role="tablist" className="inline-flex rounded-full border border-border p-1">
          {(
            [
              { key: "upcoming", label: translate(loc, "events.tabUpcoming") },
              { key: "past", label: translate(loc, "events.tabPast") },
            ] as const
          ).map((t) => (
            <Link
              key={t.key}
              href={hrefFor({ tab: t.key })}
              role="tab"
              aria-selected={tab === t.key}
              className={`inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold ${
                tab === t.key ? "bg-ink text-white" : "text-ink"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <form method="get" action={withLocale("/resources/events", loc)} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tab" value={tab} />
          <div className="flex min-w-45 flex-col gap-1.5">
            <label htmlFor="f-mode" className="text-sm font-semibold text-ink">
              {translate(loc, "events.filterMode")}
            </label>
            <select
              id="f-mode"
              name="mode"
              defaultValue={mode}
              className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
            >
              <option value="">{translate(loc, "events.allModes")}</option>
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {translate(loc, MODE_LABEL[m])}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-45 flex-col gap-1.5">
            <label htmlFor="f-market" className="text-sm font-semibold text-ink">
              {translate(loc, "events.filterMarket")}
            </label>
            <select
              id="f-market"
              name="market"
              defaultValue={market}
              className="h-11 rounded-md border border-neutral-400 bg-white px-3 text-[15px] font-medium text-ink"
            >
              <option value="">{translate(loc, "events.allMarkets")}</option>
              <option value="vn">{translate(loc, "events.marketVietnam")}</option>
              <option value="id">{translate(loc, "events.marketIndonesia")}</option>
            </select>
          </div>
          <Button type="submit">{translate(loc, "events.applyFilter")}</Button>
        </form>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(loc, "events.empty")}</p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {filtered.map((e) => (
            <li key={e.slug}>
              <Link
                href={withLocale(`/events/${e.slug}`, loc)}
                className="flex flex-wrap items-center gap-6 rounded-xl border border-border bg-white p-5"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-22 w-22 shrink-0 flex-col items-center justify-center rounded-xl ${
                    tab === "upcoming" ? "bg-[#fef4f2] text-[#891e16]" : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  <span className="text-[13px] font-bold tracking-wider uppercase">{badgeMonth(e.startDate, loc)}</span>
                  <span className="text-3xl leading-9 font-extrabold">{badgeDay(e.startDate)}</span>
                </span>
                <span className="flex min-w-70 flex-1 flex-col gap-1.5">
                  <span className="flex flex-wrap gap-1.5">
                    {e.mode && MODE_LABEL[e.mode] ? (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink">
                        {translate(loc, MODE_LABEL[e.mode])}
                      </span>
                    ) : null}
                    {e.market && MARKET_LABEL[e.market] ? (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink">
                        {translate(loc, MARKET_LABEL[e.market])}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xl leading-7 font-bold text-ink">{e.title}</span>
                  {e.summary ? <span className="text-[15px] leading-6 text-neutral-500">{e.summary}</span> : null}
                  {e.location ? <span className="text-sm leading-5 text-neutral-500">{e.location}</span> : null}
                </span>
                {tab === "upcoming" ? (
                  <span className="inline-flex h-11 shrink-0 items-center rounded-full border border-ink px-5 text-sm font-bold text-ink">
                    {translate(loc, "event.registerSubmit")}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
