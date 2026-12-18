import { redirect } from "next/navigation";
import type { Locale } from "@/lib/i18n";

/** Alias URL giống export design (About.dc.html → Who is AWING). */
export default async function WhoIsAwingRedirect({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const loc = locale === "en" ? "en" : "vi";
  redirect(`/${loc}/about`);
}