// Wi-Fi user FAQ (template 24, Đợt 3 FE v1) — route mới /support/faq (Docs Q3).
// Khung trước, nội dung sau: layout theo template 24 (breadcrumb + H1 +
// tabs chủ đề + accordion + CTA liên hệ); câu hỏi lấy từ Strapi qua
// fetchFaqs — chưa có thì empty state gọn, không câu hỏi giả.
// Tabs lọc phía server qua ?topic= (pattern như /resources ?type=), không
// cần JS client; accordion dùng <details name="faq"> của trình duyệt nên
// chỉ 1 câu mở tại 1 thời điểm, câu đầu mở sẵn.
import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { fetchFaqs } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/support/faq",
    title: `${translate(loc, "faq.title")} — AWING`,
    description: translate(loc, "faq.subtitle"),
  });
}

type Topic = "all" | "connecting" | "offers" | "privacy";

// Map category Strapi → tab template 24. Category là chuỗi giống nhau ở cả
// 2 locale (seed FAQS ghi cùng 1 giá trị cho vi + en).
// "Quảng cáo": câu hỏi phía nhà quảng cáo, không thuộc tab người dùng
// Wi-Fi nào → chỉ hiện ở tab All.
// "Offers and vouchers": seed chưa có câu hỏi voucher nào → tab trống cho
// tới khi admin điền (hiện topicEmpty, không bịa câu hỏi).
const TOPIC_BY_CATEGORY: Record<string, Exclude<Topic, "all">> = {
  "Wi-Fi": "connecting",
  "Dữ liệu": "privacy",
};

const TOPIC_LABEL_KEYS: Record<Topic, DictKey> = {
  all: "faq.tabAll",
  connecting: "faq.tabConnecting",
  offers: "faq.tabOffers",
  privacy: "faq.tabPrivacy",
};

const TOPICS: Topic[] = ["all", "connecting", "offers", "privacy"];

function topicFromParam(value: string | string[] | undefined): Topic {
  if (typeof value === "string" && (TOPICS as string[]).includes(value)) return value as Topic;
  return "all";
}

export default async function SupportFaqPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const topic = topicFromParam(sp.topic);
  const all = await fetchFaqs(loc, "force-cache");
  const filtered = topic === "all" ? all : all.filter((f) => TOPIC_BY_CATEGORY[f.category] === topic);
  const baseHref = withLocale("/support/faq", loc);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: all.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer.split(/\n\s*\n/)[0] ?? "" },
            })),
          }),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "footer.support") },
          { label: translate(loc, "faq.title") },
        ]}
      />

      <div className="mt-6 flex flex-col gap-3">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">
          {translate(loc, "faq.heading")}
        </h1>
        <p className="text-lg leading-7 text-neutral-500">{translate(loc, "faq.subtitle")}</p>
      </div>

      {all.length === 0 ? (
        <p className="mt-8">{translate(loc, "faq.empty")}</p>
      ) : (
        <>
          <div role="group" aria-label={translate(loc, "faq.topicLabel")} className="mt-8 flex flex-wrap gap-2">
            {TOPICS.map((t) => {
              const active = t === topic;
              return (
                <Link
                  key={t}
                  href={t === "all" ? baseHref : `${baseHref}?topic=${t}`}
                  aria-current={active ? "true" : undefined}
                  className={
                    active
                      ? "inline-flex min-h-10 items-center rounded-full border border-ink bg-ink px-4 text-sm font-semibold text-white"
                      : "inline-flex min-h-10 items-center rounded-full border border-border bg-white px-4 text-sm font-semibold text-ink hover:border-ink"
                  }
                >
                  {translate(loc, TOPIC_LABEL_KEYS[t])}
                </Link>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <p className="mt-8">{translate(loc, "faq.topicEmpty")}</p>
          ) : (
            <div className="mt-4 border-t border-divider">
              {filtered.map((f, i) => (
                <details
                  key={f.slug || f.question}
                  name="faq"
                  open={i === 0}
                  className="group border-b border-divider"
                >
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg leading-7 font-bold text-ink [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <svg
                      className="shrink-0 transition-transform group-open:rotate-180"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </summary>
                  <p className="mb-5 leading-7 whitespace-pre-line text-neutral-500">{f.answer}</p>
                </details>
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-neutral-100 p-6">
        <p className="text-base leading-6 text-ink">
          <strong>{translate(loc, "faq.ctaTitle")}</strong> {translate(loc, "faq.ctaText")}
        </p>
        <Link
          href={withLocale("/about/contact", loc)}
          className="inline-flex h-12 items-center rounded-full border border-ink px-6 text-sm font-bold text-ink"
        >
          {translate(loc, "faq.contactSupport")}
        </Link>
      </div>
    </main>
  );
}
