"use client";

import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";
import { withLocale } from "@/lib/i18n";

export default function LocaleNotFound() {
  const { locale, t } = useLocale();
  return (
    <main>
      <h1>{t("notFound.title")}</h1>
      <p>{t("notFound.description")}</p>
      <Link href={withLocale("/", locale)}>{t("notFound.home")}</Link>
    </main>
  );
}