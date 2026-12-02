// Quick access (template 01, Đợt 2 FE v1) — 4 thẻ lối tắt.
//
// 3 thẻ đầu link tới route thật (/network, /solutions, /resources).
// Thẻ AWING Platform chưa có URL nền tảng thật trong repo (mở Đợt 0) nên
// render dạng thẻ mờ, KHÔNG phải link — không link tới "#" giả.
import Link from "next/link";
import { translate, withLocale, type Locale } from "@/lib/i18n";

export default function HomeQuickAccess({ locale }: { locale: Locale }) {
  const cards = [
    {
      kicker: "NETWORK",
      title: translate(locale, "home.quickNetworkTitle"),
      sub: translate(locale, "home.quickNetworkSub"),
      href: withLocale("/network", locale),
    },
    {
      kicker: "SOLUTIONS",
      title: translate(locale, "home.quickSolutionsTitle"),
      sub: translate(locale, "home.quickSolutionsSub"),
      href: withLocale("/solutions", locale),
    },
    {
      kicker: "RESOURCES",
      title: translate(locale, "home.quickResourcesTitle"),
      sub: translate(locale, "home.quickResourcesSub"),
      href: withLocale("/resources", locale),
    },
  ];

  return (
    <section aria-label="Quick access" className="mx-auto max-w-7xl px-4 pb-18 sm:px-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="flex min-h-[132px] flex-col gap-2 rounded-xl border border-border bg-white p-5 text-ink no-underline"
          >
            <span className="text-xs leading-4 font-bold tracking-[0.08em] text-neutral-500">
              {card.kicker}
            </span>
            <span className="text-lg leading-6 font-bold">{card.title}</span>
            <span className="text-sm leading-5 text-neutral-500">{card.sub}</span>
          </Link>
        ))}
        <div className="flex min-h-[132px] flex-col gap-2 rounded-xl border border-border bg-surface p-5 opacity-60">
          <span className="text-xs leading-4 font-bold tracking-[0.08em] text-neutral-500">
            {translate(locale, "nav.platform").toUpperCase()}
          </span>
          <span className="text-lg leading-6 font-bold text-ink">
            {translate(locale, "home.quickPlatformTitle")}
          </span>
          <span className="text-sm leading-5 text-neutral-500">{translate(locale, "home.quickPlatformSub")}</span>
          <span className="text-xs leading-4 font-semibold text-neutral-500">{translate(locale, "home.quickPlatformPending")}</span>
        </div>
      </div>
    </section>
  );
}
