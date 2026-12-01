import { connection } from "next/server";
import { PageShell } from "@/components/page-shell";
import SignUpForm from "@/components/SignUpForm";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/signup">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/signup",
    title: translate(loc, "auth.signUpTitle"),
    description: translate(loc, "auth.signUpSubtitle"),
  });
}

export default async function SignUpPage({
  params,
  searchParams,
}: PageProps<"/[locale]/signup">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = (await searchParams) ?? {};
  const token = typeof sp.token === "string" ? sp.token : null;

  return (
    <PageShell title={translate(loc, "auth.signUpTitle")}>
      <p>{translate(loc, "auth.signUpSubtitle")}</p>
      <SignUpForm token={token} />
    </PageShell>
  );
}
