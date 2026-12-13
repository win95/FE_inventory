// Nối host AWING vào @awing/network: locale route, session thật, form lead thật (phương án D, 2026-12-13).
"use client";

import type { ReactNode } from "react";
import { NetworkProvider } from "@awing/network";
import { getLeadToken } from "@awing/network/data-api";
import { AUTH_CHANGE_EVENT, getSession } from "@/lib/auth";
import { useOpenLead } from "./LeadContext";
import { useLocale } from "./LocaleProvider";

/** Bọc trang dùng module Network với config của host AWING. */
export default function NetworkHostProvider({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const openLead = useOpenLead();
  return (
    <NetworkProvider
      locale={locale}
      authChangeEvent={AUTH_CHANGE_EVENT}
      getTier={async () => {
        const session = await getSession().catch(() => null);
        if (session) return "account";
        return getLeadToken() ? "lead" : "guest";
      }}
      onLockedAction={openLead}
    >
      {children}
    </NetworkProvider>
  );
}
