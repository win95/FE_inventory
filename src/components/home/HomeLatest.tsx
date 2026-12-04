// Latest from AWING (template 01 HOME-05, Đợt 2 FE v1).
//
// 3 bài mới nhất gộp từ articles + resources + events, xếp theo ngày
// giảm dần (cùng cách gộp của trang Home cũ). Ảnh cover chỉ hiện khi bài
// có coverUrl (article); resource/event không có field cover nên thẻ
// không có khối ảnh — không placeholder giả.
import Link from "next/link";
import CmsCoverImage from "@/components/news/CmsCoverImage";
import { translate, withLocale, type Locale } from "@/lib/i18n";

export interface LatestItem {
  href: string;
  kicker: string;
  title: string;
  meta: string;
  coverUrl: string | null;
}

export default function HomeLatest({ locale, items }: { locale: Locale; items: LatestItem[] }) {
  return (
    <section className="site-container flex flex-col gap-8 py-22">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl leading-10 font-extrabold text-ink">{translate(locale, "home.showcaseTitle")}</h2>
        <Link
          href={withLocale("/resources", locale)}
          className="text-sm font-bold text-brand hover:underline"
        >
          {translate(locale, "home.latestAll")} →
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-[15px] leading-6 text-ink">{translate(locale, "home.emptyShowcase")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="flex flex-col gap-3 text-ink no-underline">
              {item.coverUrl ? (
                <CmsCoverImage src={item.coverUrl} alt={item.title} variant="featured" className="max-w-none" />
              ) : (
                <div className="flex aspect-video items-center justify-center rounded-xl border border-border bg-neutral-100 text-sm text-neutral-500">
                  {item.kicker || "Cover"}
                </div>
              )}
              {item.kicker ? (
                <span className="text-xs leading-4 font-bold tracking-[0.08em] text-neutral-500 uppercase">
                  {item.kicker}
                </span>
              ) : null}
              <span className="text-xl leading-7 font-bold">{item.title}</span>
              {item.meta ? <span className="text-sm leading-5 text-neutral-500">{item.meta}</span> : null}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
