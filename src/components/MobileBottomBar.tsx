// CTA cố định dưới màn hình mobile (FE 17, Docs §4.1): chỉ hiện dưới
// breakpoint md. Nút Get data mở dialog lead; Talk to us sang /about/contact.
// Layout chừa padding-bottom tương ứng trên mobile để thanh này không che
// nội dung (xem [locale]/layout.tsx).
"use client";

import Link from "next/link";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";

export default function MobileBottomBar({
  onOpenLead,
}: {
  onOpenLead: (source: string) => void;
}) {
  const { locale, t } = useLocale();
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => onOpenLead("mobile-bar")}>
        {t("nav.getData")}
      </button>
      <Link href={withLocale("/about/contact", locale)}>{t("nav.talkToUs")}</Link>
    </div>
  );
}
