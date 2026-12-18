import { connection } from "next/server";
import ActivateForm from "@/components/ActivateForm";
import { PageShell } from "@/components/page-shell";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/activate">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/account/activate",
    title: translate(loc, "auth.activateTitle"),
    description: translate(loc, "auth.activateTitle"),
  });
}

export default async function ActivatePage({
  params,
  searchParams,
}: PageProps<"/[locale]/account/activate">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const sp = (await searchParams) ?? {};
  const token = typeof sp.token === "string" ? sp.token : null;

  return (
    <PageShell title={translate(loc, "auth.activateTitle")}>
      {token ? (
        <ActivateForm token={token} />
      ) : (
        <p role="alert" className="mt-6 text-sm text-brand">
          {translate(loc, "auth.activateNotFound")}
        </p>
      )}
    </PageShell>
  );
}
