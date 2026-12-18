// Redirect vĩnh viễn /faq → /support/faq (Docs Q3, Đợt 3 FE v1).
// permanentRedirect = 308 (theo docs Next.js trong node_modules), giữ
// nguyên locale. Redirect chạy trước render nên không cần generateMetadata.
import { permanentRedirect } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export default async function FaqRedirectPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  permanentRedirect(`/${loc}/support/faq`);
}
