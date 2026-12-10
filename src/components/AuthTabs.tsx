// Khung auth chung cho /account/login + /account/create (Đợt 4, template 25).
//
// Hai route riêng vẫn hoạt động (link cũ không vỡ) nhưng nội dung dùng
// chung component này: tab "Log in" / "Create account" trên cùng 1 trang,
// tiêu đề/phụ đổi theo tab. Tab active đồng bộ với route — tab là <Link>
// sang route còn lại (giữ ?next=, và ?token= khi sang /account/create), không giữ
// tab trong state nên không thể lệch khỏi URL.
//
// SSO Google ĐÃ bật: nút "Tiếp tục với Google" đi thẳng tới IdP Google
// qua Keycloak (kc_idp_hint=google, realm google IdP enabled:true).
// Microsoft vẫn chỉ là UI chờ (không có IdP trong realm). Link "Đăng
// nhập bằng Keycloak" (OIDC thật, qua BE) vẫn nằm trong SignInForm.
// Khối "EXISTING AWING CLIENT?": Ads Manager/AAP cũng chỉ là chờ — repo
// chưa có URL nền tảng thật nên không bịa link.
// "Quên mật khẩu?" đã có sẵn dạng inline trong SignInForm (gọi BE POST
// /v1/auth/forgot-password) nên không thêm trang riêng.
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";

export type AuthTab = "login" | "create";

function buildHref(
  path: "/account/login" | "/account/create",
  locale: "vi" | "en",
  next: string | null,
  token: string | null,
): string {
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (path === "/account/create" && token) params.set("token", token);
  const query = params.toString();
  return withLocale(path, locale) + (query ? `?${query}` : "");
}

export default function AuthTabs({
  tab,
  next,
  token,
  children,
}: {
  tab: AuthTab;
  next: string | null;
  token: string | null;
  children: ReactNode;
}) {
  const { locale, t } = useLocale();
  const isLogin = tab === "login";
  const title = t(isLogin ? "auth.loginTitle" : "auth.createTitle");
  const subtitle = t(isLogin ? "auth.loginSubtitle" : "auth.createSubtitle");
  const tabClass = (active: boolean) =>
    active
      ? "flex h-11 items-center justify-center rounded-full bg-ink text-[15px] font-bold text-white"
      : "flex h-11 items-center justify-center rounded-full text-[15px] font-bold text-ink hover:bg-page";
  const benefits = [
    "auth.benefitSavedViews",
    "auth.benefitHistory",
    "auth.benefitDataFiles",
    "auth.benefitExportDelete",
  ] as const;

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-14">
      <div className="flex flex-wrap items-start gap-8">
        <section className="flex min-w-0 flex-1 basis-[420px] flex-col gap-5 rounded-xl border border-outline bg-white p-8">
          <div role="tablist" aria-label={title} className="grid grid-cols-2 rounded-full border border-outline p-1">
            <Link
              role="tab"
              aria-selected={isLogin}
              href={buildHref("/account/login", locale, next, token)}
              className={tabClass(isLogin)}
            >
              {t("auth.tabLogin")}
            </Link>
            <Link
              role="tab"
              aria-selected={!isLogin}
              href={buildHref("/account/create", locale, next, token)}
              className={tabClass(!isLogin)}
            >
              {t("auth.tabCreate")}
            </Link>
          </div>
          <h1 className="text-[28px] leading-9 font-extrabold">{title}</h1>
          <p className="text-[15px] leading-[22px] text-neutral-500">{subtitle}</p>
          <div className="grid gap-3">
            {/* OAuth đi thẳng tới Google qua Keycloak (kc_idp_hint): <a> thường, không <Link> (không prefetch). */}
            <a
              href="/api/backend/api/auth/keycloak?kc_idp_hint=google"
              className="flex h-[52px] items-center justify-center rounded-full border border-ink text-[15px] font-bold text-ink hover:bg-page"
            >
              {t("auth.continueWithGoogle")}
            </a>
            <span
              aria-disabled="true"
              title={t("auth.ssoSoon")}
              className="flex h-[52px] cursor-not-allowed items-center justify-center rounded-full border border-ink text-[15px] font-bold text-neutral-500/50"
            >
              {t("auth.continueWithMicrosoft")}
            </span>
            <p className="text-[13px] leading-5 text-neutral-500">{t("auth.ssoSoon")}</p>
          </div>
          <div className="flex items-center gap-3 text-[13px] text-neutral-500">
            <span className="h-px flex-1 bg-outline" />
            {t("auth.orWithEmail")}
            <span className="h-px flex-1 bg-outline" />
          </div>
          {children}
          <span className="text-[13px] leading-5 text-neutral-500">
            {t("auth.leadCarryOver")}
          </span>
        </section>
        <aside className="flex min-w-0 flex-1 basis-[360px] flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-xl border border-outline bg-white p-6">
            <h2 className="text-xl leading-7 font-extrabold">{t("auth.benefitsTitle")}</h2>
            <ul className="list-disc pl-5 text-[15px] leading-[26px]">
              {benefits.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3 rounded-xl bg-ink p-6 text-white">
            <span className="text-xs font-bold tracking-[0.08em] text-white/60">
              {t("auth.existingClientEyebrow")}
            </span>
            <span className="text-[17px] leading-6 font-bold">
              {t("auth.existingClientTitle")}
            </span>
            <div className="flex flex-wrap gap-2">
              <span
                aria-disabled="true"
                title={t("auth.platformSoon")}
                className="inline-flex h-11 cursor-not-allowed items-center rounded-full border border-white/50 px-[18px] text-sm font-bold text-white/50"
              >
                {t("auth.adsManager")} ↗
              </span>
              <span
                aria-disabled="true"
                title={t("auth.platformSoon")}
                className="inline-flex h-11 cursor-not-allowed items-center rounded-full border border-white/50 px-[18px] text-sm font-bold text-white/50"
              >
                {t("auth.aap")} ↗
              </span>
            </div>
            <p className="text-xs text-white/60">{t("auth.platformSoon")}</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
