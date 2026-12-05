import { connection } from "next/server";
import AuthTabs from "@/components/AuthTabs";
import SignInForm from "@/components/SignInForm";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/account/login">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/account/login",
    title: translate(loc, "auth.loginTitle"),
    description: translate(loc, "auth.loginSubtitle"),
  });
}

export default async function SignInPage({
  searchParams,
}: PageProps<"/[locale]/account/login">) {
  await connection();
  const sp = (await searchParams) ?? {};
  const next = typeof sp.next === "string" ? sp.next : null;

  return (
    <AuthTabs tab="login" next={next} token={null}>
      <SignInForm next={next} />
    </AuthTabs>
  );
}
