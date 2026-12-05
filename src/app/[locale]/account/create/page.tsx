import { connection } from "next/server";
import AuthTabs from "@/components/AuthTabs";
import SignUpForm from "@/components/SignUpForm";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/account/create">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/account/create",
    title: translate(loc, "auth.createTitle"),
    description: translate(loc, "auth.createSubtitle"),
  });
}

export default async function SignUpPage({
  searchParams,
}: PageProps<"/[locale]/account/create">) {
  await connection();
  const sp = (await searchParams) ?? {};
  const token = typeof sp.token === "string" ? sp.token : null;
  const next = typeof sp.next === "string" ? sp.next : null;

  return (
    <AuthTabs tab="create" next={next} token={token}>
      <SignUpForm token={token} />
    </AuthTabs>
  );
}
