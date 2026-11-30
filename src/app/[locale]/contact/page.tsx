import { connection } from "next/server";
import ContactForm from "@/components/ContactForm";
import ContactInfo from "@/components/ContactInfo";
import LeadForm from "@/components/LeadForm";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { fetchGlobal } from "@/lib/strapi";

export const instant = false;

const HQ_MAP_QUERY = "Tòa VCCI, 9 Đào Duy Anh, Hà Nội";
const HQ_MAP_URL = `https://www.google.com/maps?q=${encodeURIComponent(HQ_MAP_QUERY)}&output=embed`;

const SOCIAL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  zalo: "Zalo OA",
  tiktok: "TikTok",
};

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/contact",
    title: translate(loc, "contactPage.title"),
    description: translate(loc, "contactPage.subtitle"),
  });
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const global = await fetchGlobal(loc).catch(() => null);
  const socials = global?.socialLinks ?? [];

  return (
    <PageShell title={translate(loc, "contactPage.title")}>
      <p>{translate(loc, "contactPage.subtitle")}</p>
      <ContactForm />
      <h2>{translate(loc, "contactPage.asideTitle")}</h2>
      <ContactInfo />
      <h2>{translate(loc, "contactPage.mapTitle")}</h2>
      <iframe title={translate(loc, "contactPage.mapTitle")} src={HQ_MAP_URL} loading="lazy" width="100%" height={240} />
      {socials.length > 0 && (
        <ul>
          {socials.map((s) => (
            <li key={s.platform}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {SOCIAL_LABELS[s.platform] ?? s.platform}
              </a>
            </li>
          ))}
        </ul>
      )}
      <h2>{translate(loc, "contactPage.leadTitle")}</h2>
      <p>{translate(loc, "contactPage.leadBody")}</p>
      <LeadForm mode="embedded" source="contact" />
    </PageShell>
  );
}