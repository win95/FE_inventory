import type { Metadata } from "next";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

// Leadership (khung trống, frame-first — báo cáo header §3.11):
// trang con thứ 2 của Who is (/about/leadership). Nội dung (danh sách
// ban lãnh đạo) CHƯA có — không bịa tên/chức danh, chỉ dựng khung hero +
// dòng chờ nội dung; BA/Strapi bổ sung sau.
export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/leadership",
    title: `${translate(loc, "leadership.title")} — AWING`,
    description: translate(loc, "leadership.subtitle"),
  });
}

export default async function LeadershipPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;

  return (
    <PageShell title={translate(loc, "leadership.title")}>
      <p>{translate(loc, "leadership.subtitle")}</p>
      <p>{translate(loc, "leadership.empty")}</p>
    </PageShell>
  );
}
