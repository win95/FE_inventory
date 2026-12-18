// Nút đăng xuất trên trang /account (FE 68, R2-3): gọi route handler
// logout (BE thu hồi token + xoá cookie) rồi về /signin.
"use client";

import { useRouter } from "next/navigation";
import { logoutAccount } from "@/lib/auth";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";

export default function AccountLogoutButton() {
  const { locale, t } = useLocale();
  const router = useRouter();

  const onClick = () => {
    logoutAccount()
      .then(() => {
        router.push(withLocale("/account/login", locale));
        router.refresh();
      })
      .catch(() => {
        router.push(withLocale("/account/login", locale));
      });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="h-11 rounded-lg border border-border px-4 text-sm text-neutral-500 hover:text-ink"
    >
      {t("auth.signOut")}
    </button>
  );
}
