// Careers list (template 21, Đợt 1B FE v1) — KHUNG.
//
// - Hero nền tối + breadcrumb theo template 21 (Careers nằm dưới mục
//   Company cùng trang About nên breadcrumb là About › Careers).
// - Filter Department / Location là 2 <select> đồng bộ URL
//   (?department=&location=) qua JobFilters (page-local, client) —
//   đổi lựa chọn là submit form GET ngay, không cần nút submit.
// - Chỉ hiện job còn hạn: không deadline hoặc deadline >= hôm nay
//   (giờ VN — getTodayIso()); job hết hạn tự ẩn khỏi list.
// - Đếm số vị trí đang mở sau filter; cards theo template: tiêu đề +
//   phòng ban · loại hình + địa điểm + "Apply by [deadline]".
// - CTA cuối trang dùng key jobs.openApplication. Form "open application"
//   riêng ở /careers/open-application (B3 FE v1) — nối CvApplicationForm
//   với slug sentinel "open-application" tới BE POST /api/jobs/{slug}/apply.
import type { Metadata } from "next";
import Link from "next/link";
import JobFilters from "./JobFilters";
import { fetchJobs } from "@/lib/strapi";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd, localizedUrl, pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/format";
import { getTodayIso } from "@/lib/now";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/careers",
    title: `${translate(loc, "jobs.title")} — AWING`,
    description: translate(loc, "jobs.subtitle"),
  });
}

const TYPE_LABEL: Record<string, DictKey> = {
  "full-time": "jobs.typeFullTime",
  contract: "jobs.typeContract",
  internship: "jobs.typeInternship",
  "part-time": "jobs.typePartTime",
};

export default async function CareersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;

  // Strapi lỗi/trống → list rỗng, trang vẫn dựng + empty state (theo
  // pattern /solutions), thay vì 500.
  const all = await fetchJobs(loc, "force-cache").catch(() => []);
  const today = await getTodayIso();
  const open = all.filter((j) => !j.deadline || j.deadline >= today);
  const departments = [...new Set(open.map((j) => j.department).filter(Boolean))].sort();
  const locations = [...new Set(open.map((j) => j.location).filter(Boolean))].sort();
  // Giá trị filter lạ (không có trong dữ liệu) coi như không lọc — tránh
  // trang trống khó hiểu vì 1 tham số URL gõ sai.
  const department =
    typeof sp.department === "string" && departments.includes(sp.department) ? sp.department : "";
  const location = typeof sp.location === "string" && locations.includes(sp.location) ? sp.location : "";
  const filtered = open.filter(
    (j) => (!department || j.department === department) && (!location || j.location === location),
  );

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: translate(loc, "about.title"), url: localizedUrl(loc, "/about") },
              { name: translate(loc, "jobs.title"), url: localizedUrl(loc, "/about/careers") },
            ]),
          ),
        }}
      />
      <section className="bg-[#111318] text-white">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-18 sm:px-6">
          <nav
            aria-label={translate(loc, "ui.breadcrumb")}
            className="flex flex-wrap items-center gap-2 text-sm text-neutral-300"
          >
            <Link href={withLocale("/about", loc)} className="hover:text-white">
              {translate(loc, "about.title")}
            </Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page" className="font-semibold text-white">
              {translate(loc, "jobs.title")}
            </span>
          </nav>
          <h1 className="mt-5 max-w-3xl text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">
            {translate(loc, "jobs.title")}
          </h1>
          <p className="mt-3 max-w-3xl text-lg leading-7 text-neutral-300">{translate(loc, "jobs.subtitle")}</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end gap-4">
          <JobFilters
            action={withLocale("/about/careers", loc)}
            departments={departments}
            locations={locations}
            department={department}
            location={location}
            labels={{
              department: translate(loc, "jobs.filterDepartment"),
              location: translate(loc, "jobs.filterLocation"),
              all: translate(loc, "jobs.filterAll"),
            }}
          />
          <p aria-live="polite" className="flex-1 text-right text-sm leading-11 text-neutral-500">
            <strong className="text-ink">{filtered.length}</strong> {translate(loc, "jobs.openRoles")}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-xl border border-border bg-surface px-5 py-8 text-center">
            <p className="text-[15px] leading-6 text-ink">{translate(loc, "jobs.empty")}</p>
            {department || location ? (
              <p className="mt-3">
                <Link
                  href={withLocale("/about/careers", loc)}
                  className="text-sm font-bold text-brand hover:underline"
                >
                  {translate(loc, "jobs.backToList")}
                </Link>
              </p>
            ) : null}
          </div>
        ) : (
          <ul className="mt-6">
            {filtered.map((j) => (
              <li key={j.slug} className="border-t border-border last:border-b">
                <Link
                  href={withLocale(`/careers/${j.slug}`, loc)}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-6 text-ink"
                >
                  <span className="flex min-w-90 flex-1 flex-col gap-1">
                    <span className="text-xl leading-7 font-bold">{j.title}</span>
                    <span className="text-sm text-neutral-500">
                      {j.department} · {TYPE_LABEL[j.type] ? translate(loc, TYPE_LABEL[j.type]) : j.type}
                    </span>
                  </span>
                  <span className="w-50 text-[15px]">{j.location}</span>
                  {j.deadline ? (
                    <span className="w-40 text-sm text-neutral-500">
                      {translate(loc, "jobs.applyBy")} {formatDate(j.deadline, loc)}
                    </span>
                  ) : null}
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div
          id="open-application"
          className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface p-6"
        >
          <p className="text-base leading-6">
            <strong>{translate(loc, "jobs.openApplication")}</strong>
          </p>
          <Link
            href={withLocale("/about/careers/open-application", loc)}
            className="inline-flex h-12 items-center rounded-full border border-ink px-6 text-sm font-bold text-ink"
          >
            {translate(loc, "jobs.sendOpenApplication")}
          </Link>
        </div>
      </section>
    </main>
  );
}
