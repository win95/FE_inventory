// Trang Contact (template 23, Đợt 3 FE v1) — KHUNG theo template, không nội
// dung giả: H1 + email/hotline, 3 thẻ đối tượng (2 thẻ preselect loại yêu
// cầu trong form qua ?type=, thẻ Wi-Fi users sang /support/faq), form liên
// hệ (ContactForm → BE POST /api/contact), khối văn phòng (địa chỉ từ
// Strapi Global; seed hiện chỉ có city nên địa chỉ lấy theo bảng fallback
// chính thức dưới đây — cùng nguồn với ContactInfo — admin cập nhật
// address trong Strapi thì CMS thắng), nút Get directions ra Google Maps
// (KHÔNG nhúng iframe map), Follow AWING chỉ khi Strapi có URL thật.
import { connection } from "next/server";
import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import Breadcrumb from "@/components/ui/Breadcrumb";
import { translate, withLocale, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { fetchGlobal } from "@/lib/strapi";

export const instant = false;

const BUSINESS_EMAIL = "business@awing.vn";
const HOTLINE_DISPLAY = "0901 050 517";
const HOTLINE_TEL = "tel:+84901050517";

// Địa chỉ văn phòng chính thức (kiểm chứng từ awing.vn/vi/contact-us,
// cùng nguồn với ContactInfo) — dùng khi Strapi Global chưa có address.
const FALLBACK_ADDRESSES: Record<string, string> = {
  "ha noi": "Tầng 21, tòa VCCI, số 9 Đào Duy Anh, Phường Kim Liên, Hà Nội",
  "ho chi minh city": "Tầng 7, DC Tower, 111D Lý Chính Thắng, Thành phố Hồ Chí Minh",
  "tp. ho chi minh": "Tầng 7, DC Tower, 111D Lý Chính Thắng, Thành phố Hồ Chí Minh",
  jakarta: "AIA Central Tower 25th Floor, Jl. Jenderal Sudirman Kav. 48A, Jakarta",
};

const FALLBACK_CITIES: Record<Locale, string[]> = {
  vi: ["Hà Nội", "TP. Hồ Chí Minh", "Jakarta"],
  en: ["Ha Noi", "Ho Chi Minh City", "Jakarta"],
};

// ?type= trên URL → giá trị `type` gửi về backend (giữ nguyên tiếng Việt).
const TYPE_BY_QUERY: Record<string, string> = {
  ads: "Liên hệ quảng cáo",
  network: "Hợp tác phát triển mạng lưới",
};

const SOCIAL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  zalo: "Zalo OA",
  tiktok: "TikTok",
};

/** Chuỗi không dấu, không phân biệt hoa/thường (vd. "Hà Nội" khớp "ha noi"). */
function foldCity(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export async function generateMetadata({ params }: PageProps<"/[locale]/about/contact">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/about/contact",
    title: translate(loc, "contactPage.title"),
    description: translate(loc, "contactPage.subtitle"),
  });
}

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = await searchParams;
  const typeParam = typeof sp.type === "string" ? sp.type : "";
  const initialType = TYPE_BY_QUERY[typeParam];
  const global = await fetchGlobal(loc).catch(() => null);
  const socials = global?.socialLinks ?? [];
  const offices =
    global && global.offices.length > 0
      ? global.offices.map((o) => ({
          city: o.city,
          address: o.address ?? FALLBACK_ADDRESSES[foldCity(o.city)] ?? null,
        }))
      : FALLBACK_CITIES[loc].map((city) => ({
          city,
          address: FALLBACK_ADDRESSES[foldCity(city)] ?? null,
        }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Breadcrumb
        items={[
          { label: translate(loc, "footer.home"), href: withLocale("/", loc) },
          { label: translate(loc, "contactPage.title") },
        ]}
      />
      <div className="mt-6 flex flex-wrap items-start gap-12">
        <div className="flex min-w-80 flex-1 flex-col gap-6">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink sm:text-5xl">
            {translate(loc, "contactPage.title")}
          </h1>
          <p className="text-lg leading-7 text-neutral-500">{translate(loc, "contactPage.subtitle")}</p>
          <div className="flex flex-col gap-3">
            <a href={`mailto:${BUSINESS_EMAIL}`} className="text-lg font-bold text-ink hover:text-brand">
              {BUSINESS_EMAIL}
            </a>
            <a href={HOTLINE_TEL} className="text-lg font-bold text-ink hover:text-brand">
              {HOTLINE_DISPLAY}
            </a>
          </div>
          <div>
            <span className="text-sm font-bold text-ink">{translate(loc, "contactPage.audienceTitle")}</span>
            <div className="mt-2 flex flex-col gap-2">
              <Link
                href={withLocale("/about/contact?type=ads#contact-form", loc)}
                className="rounded-xl border border-outline p-4 text-ink no-underline hover:border-brand"
              >
                <strong>{translate(loc, "contactPage.audienceBrands")}</strong>
                <span className="block text-sm text-neutral-500">
                  {translate(loc, "contactPage.audienceBrandsDesc")}
                </span>
              </Link>
              <Link
                href={withLocale("/about/contact?type=network#contact-form", loc)}
                className="rounded-xl border border-outline p-4 text-ink no-underline hover:border-brand"
              >
                <strong>{translate(loc, "contactPage.audienceVenues")}</strong>
                <span className="block text-sm text-neutral-500">
                  {translate(loc, "contactPage.audienceVenuesDesc")}
                </span>
              </Link>
              <Link
                href={withLocale("/support/faq", loc)}
                className="rounded-xl border border-outline p-4 text-ink no-underline hover:border-brand"
              >
                <strong>{translate(loc, "contactPage.audienceWifi")}</strong>
                <span className="block text-sm text-neutral-500">
                  {translate(loc, "contactPage.audienceWifiDesc")}
                </span>
              </Link>
            </div>
          </div>
        </div>
        <div className="min-w-80 flex-1">
          <ContactForm initialType={initialType} />
        </div>
      </div>
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold text-ink">{translate(loc, "contactPage.officesTitle")}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {offices.map((o) => (
            <div key={o.city} className="flex flex-col gap-1 rounded-xl border border-outline p-5">
              <span className="text-lg font-bold text-ink">{o.city}</span>
              {o.address ? <span className="text-sm text-neutral-500">{o.address}</span> : null}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address ?? o.city)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 text-sm font-bold text-brand hover:underline"
              >
                {translate(loc, "contactPage.directions")}
              </a>
            </div>
          ))}
        </div>
      </section>
      {socials.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-ink">{translate(loc, "contactPage.socialTitle")}:</span>
          {socials.map((s) => (
            <a
              key={s.platform}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center rounded-full border border-outline px-4 text-sm font-semibold text-ink no-underline hover:border-brand"
            >
              {SOCIAL_LABELS[s.platform] ?? s.platform}
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
