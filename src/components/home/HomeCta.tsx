// CTA band cuối trang Home (template 01, Đợt 2 FE v1).
//
// 2 nút theo template: Get data → /network, Talk to us → /contact
// (template link About; /contact có form liên hệ nên hợp ý "Talk to us"
// hơn — coordinator chốt lại nếu muốn đổi sang /about).
// Band này KHÔNG kèm LeadForm: form nằm ở /contact.
import Link from "next/link";
import { translate, withLocale, type Locale } from "@/lib/i18n";

export default function HomeCta({ locale }: { locale: Locale }) {
  return (
    <section className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-4 py-18 sm:px-6">
        <div className="flex min-w-80 flex-1 flex-col gap-3">
          <h2 className="text-3xl leading-[1.3] font-extrabold sm:text-4xl">
            {translate(locale, "home.ctaHeading")}
          </h2>
          <p className="text-lg leading-7 text-neutral-300">
            {translate(locale, "home.ctaSubheading")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href={withLocale("/network", locale)}
            className="inline-flex h-[52px] items-center rounded-full bg-brand px-7 text-base font-bold text-white"
          >
            {translate(locale, "home.heroGetData")}
          </Link>
          <Link
            href={withLocale("/contact", locale)}
            className="inline-flex h-[52px] items-center rounded-full border border-white bg-transparent px-7 text-base font-bold text-white"
          >
            {translate(locale, "home.heroTalkToUs")}
          </Link>
        </div>
      </div>
    </section>
  );
}
