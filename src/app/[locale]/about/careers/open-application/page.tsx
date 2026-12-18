// Đơn ứng tuyển chung (template 21, B3 FE v1) — route mới.
//
// - CTA "open application" ở /careers dẫn tới đây thay vì /contact.
// - Dùng lại CvApplicationForm với slug sentinel "open-application":
//   BE POST /api/jobs/{job_slug}/apply KHÔNG kiểm tra job có tồn tại
//   (chỉ check regex slug — xem be-inventory/app/routers/registrations.py:
//   _SLUG_RE cho phép "open-application"), chỉ insert thẳng vào
//   job_applications. KHÔNG bịa endpoint mới, KHÔNG sửa BE.
// - Route tĩnh này thắng route động /careers/[slug] theo thứ tự ưu tiên
//   của Next.js, nên không bị nhầm thành job detail slug lạ.
// - Không gắn job cụ thể: tiêu đề + ghi chú nói rõ đây là đơn chung.
import type { Metadata } from "next";
import CvApplicationForm from "@/components/CvApplicationForm";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/careers/open-application",
    title: `${translate(loc, "jobs.openApplicationTitle")} — AWING`,
    description: translate(loc, "jobs.openApplicationNote"),
  });
}

export default async function OpenApplicationPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "about.title"), url: localizedUrl(loc, "/about") },
              { name: translate(loc, "jobs.title"), url: localizedUrl(loc, "/about/careers") },
              { name: translate(loc, "jobs.openApplicationTitle"), url: localizedUrl(loc, "/about/careers/open-application") },
            ]),
          ),
        }}
      />
      <Breadcrumb
        items={[
          { label: translate(loc, "about.title"), href: withLocale("/about", loc) },
          { label: translate(loc, "jobs.title"), href: withLocale("/about/careers", loc) },
          { label: translate(loc, "jobs.openApplicationTitle") },
        ]}
      />

      <header className="mt-6 max-w-3xl">
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">
          {translate(loc, "jobs.openApplicationTitle")}
        </h1>
        <p className="mt-3 text-lg leading-7 text-neutral-500">{translate(loc, "jobs.openApplicationNote")}</p>
      </header>

      <div className="mt-8 max-w-xl">
        <CvApplicationForm slug="open-application" />
      </div>

      <p className="mt-10">
        <a href={withLocale("/about/careers", loc)} className="text-sm font-bold text-brand hover:underline">
          {translate(loc, "jobs.backToList")}
        </a>
      </p>
    </main>
  );
}
