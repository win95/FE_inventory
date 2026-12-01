import { connection } from "next/server";
import { PageShell } from "@/components/page-shell";
import SignInForm from "@/components/SignInForm";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/signin">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/signin",
    title: translate(loc, "auth.signInTitle"),
    description: translate(loc, "auth.signInSubtitle"),
  });
}

export default async function SignInPage({
  params,
  searchParams,
}: PageProps<"/[locale]/signin">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = (await searchParams) ?? {};
  const next = typeof sp.next === "string" ? sp.next : null;

  return (
    <PageShell title={translate(loc, "auth.signInTitle")}>
      <p>{translate(loc, "auth.signInSubtitle")}</p>
      <SignInForm next={next} />
    </PageShell>
  );
}
