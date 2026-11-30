import type { Metadata } from "next";
import { connection } from "next/server";
import { PageShell } from "@/components/page-shell";
import { confirmNewsletter } from "@/lib/api";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return {
    ...pageMetadata({
      locale: loc,
      path: "/newsletter/confirm",
      title: `${translate(loc, "newsconfirm.title")} — AWING`,
      description:
        loc === "en" ? "Confirm your AWING newsletter subscription." : "Xác nhận đăng ký nhận tin AWING.",
    }),
    robots: { index: false, follow: false },
  };
}

export default async function NewsletterConfirmPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  await connection();
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";

  let state: "done" | "error" | "noToken" = "noToken";
  if (token) {
    try {
      const result = await confirmNewsletter(token, loc);
      state = result.confirmed ? "done" : "error";
    } catch {
      state = "error";
    }
  }

  const message =
    state === "done"
      ? translate(loc, "newsconfirm.done")
      : state === "error"
        ? translate(loc, "newsconfirm.error")
        : translate(loc, "newsconfirm.noToken");

  return (
    <PageShell title={translate(loc, "newsconfirm.title")}>
      <p>{message}</p>
    </PageShell>
  );
}