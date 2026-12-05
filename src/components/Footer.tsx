// Footer Đợt 0 FE v1 (template 09-component-sitefooter + Docs §4.4):
// lưới 6 cột — brand chiếm 2, Sản phẩm | Dữ liệu & Tài nguyên | Về chúng tôi |
// Hỗ trợ — + dải Liên hệ (ContactInfo, form nhận tin, market selector) +
// thanh cuối (© + Privacy/Terms/Cookie settings/Wi-Fi user FAQ).
// Logic giữ nguyên từ R1-2 (FE 18, Docs §4.4): form nhận tin gửi POST
// /api/newsletter (lưu email, double opt-in ở BE 17 / R1-4); link mạng xã
// hội (FE 48, SOC.01) lấy từ single Global trong Strapi — có URL trong CMS
// thì là link thật, chưa có thì hiện mờ. Ẩn trên /advertisers như trang mẫu
// Figma và trên /network/embed (trang nhúng không chrome, FE 57).
// Mọi mục đều là link tới trang đã có thật (quy ước "không nút chết") —
// ngoại lệ: mục mờ "Đăng nhập ACM/AAP" (SSO ở R4) và social chưa có link.
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ContactInfo from "./ContactInfo";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";
import { PRODUCTS } from "@/lib/products";
import { subscribeNewsletter } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { Modal } from "./ui";
import type { CmsSocialLink } from "@/lib/types";

const SOCIAL_LABELS: Record<string, string> = {
  facebook: "Facebook",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  zalo: "Zalo OA",
  tiktok: "TikTok",
};

const SOCIALS = ["Facebook", "LinkedIn", "YouTube", "Zalo OA", "TikTok"];

// Market selector (template 09): 3 thị trường, link ngoài.
const MARKETS = [
  { key: "footer.marketVietnam", href: "https://awing.vn" },
  { key: "footer.marketIndonesia", href: "https://awing.global/id" },
  { key: "footer.marketGlobal", href: "https://awing.global" },
] as const;

const COL_TITLE = "text-sm font-semibold text-ink";
const LINK_CLS = "block py-1 text-sm text-neutral-500 hover:text-ink";
const SOCIAL_CLS =
  "inline-flex min-h-9 items-center rounded-full border border-outline bg-white px-3 text-[13px] font-semibold text-ink hover:border-ink";

export default function Footer({ socials = [], year }: { socials?: CmsSocialLink[]; year: string }) {
  const { locale, setLocale, t } = useLocale();
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [newsState, setNewsState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [cookieOpen, setCookieOpen] = useState(false);
  if (
    pathname === withLocale("/advertisers", locale) ||
    pathname === withLocale("/network/embed", locale)
  )
    return null;

  const link = (label: string, href: string | null) =>
    href ? (
      <Link href={href} className={LINK_CLS}>
        {label}
      </Link>
    ) : (
      <span title={t("nav.noDestination")} className={LINK_CLS}>
        {label}
      </span>
    );

  const submitNewsletter = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsState("error");
      return;
    }
    setNewsState("sending");
    try {
      await subscribeNewsletter({ email: trimmed, locale }, locale);
      setNewsState("done");
    } catch (err: unknown) {
      setNewsState("error");
      if (err instanceof ApiError) {
        // Lỗi backend đã có message tiếng Việt — hiện qua trạng thái lỗi.
        void err;
      }
    }
  };

  return (
    <footer className="border-t border-outline bg-page">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-6">
          {/* Thương hiệu + Follow AWING */}
          <div className="lg:col-span-2">
            <p className="text-[28px] font-extrabold leading-9 tracking-tight text-brand">AWING</p>
            <p className="mt-3 text-sm leading-5 text-neutral-500">{t("footer.about")}</p>
            <p className={`mt-6 ${COL_TITLE}`}>{t("footer.followAwing")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {socials.length > 0
                ? socials.map((s) => (
                    <a
                      key={s.platform}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={SOCIAL_CLS}
                    >
                      {SOCIAL_LABELS[s.platform] ?? s.platform}
                    </a>
                  ))
                : SOCIALS.map((name) => (
                    <span key={name} title={t("footer.socialSoon")} className={`${SOCIAL_CLS} opacity-50`}>
                      {name}
                    </span>
                  ))}
            </div>
          </div>

          <nav aria-label={t("footer.products")}>
            <p className={COL_TITLE}>{t("footer.products")}</p>
            <ul className="mt-3">
              {PRODUCTS.map((product) => (
                <li key={product.slug}>{link(product.name, withLocale(`/products/${product.slug}`, locale))}</li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("footer.dataResources")}>
            <p className={COL_TITLE}>{t("footer.dataResources")}</p>
            <ul className="mt-3">
              <li>{link(t("nav.dataOverview"), withLocale("/network", locale))}</li>
              <li>{link(t("nav.dataExplorer"), withLocale("/network?view=explorer", locale))}</li>
              <li>{link(t("nav.dataHeatmap"), withLocale("/network?view=heatmap", locale))}</li>
              <li>{link(t("nav.resReports"), withLocale("/resources?type=report", locale))}</li>
              <li>{link(t("nav.resPapers"), withLocale("/resources?type=paper", locale))}</li>
              <li>{link(t("nav.resCaseStudies"), withLocale("/resources?type=case-study", locale))}</li>
              <li>{link(t("nav.resEvents"), withLocale("/resources/events", locale))}</li>
              <li>{link(t("nav.resNews"), withLocale("/resources/news", locale))}</li>
            </ul>
          </nav>

          <nav aria-label={t("footer.company")}>
            <p className={COL_TITLE}>{t("footer.company")}</p>
            <ul className="mt-3">
              <li>{link(t("nav.compAbout"), withLocale("/about", locale))}</li>
              <li>{link(t("nav.compPartners"), withLocale("/about/partners", locale))}</li>
              <li>{link(t("nav.compCustomers"), withLocale("/about/clients", locale))}</li>
              <li>{link(t("nav.compInvestors"), withLocale("/about/investors", locale))}</li>
              <li>{link(t("nav.compCareers"), withLocale("/about/careers", locale))}</li>
              <li>{link(t("nav.compContact"), withLocale("/about/contact", locale))}</li>
            </ul>
          </nav>

          <nav aria-label={t("footer.support")}>
            <p className={COL_TITLE}>{t("footer.support")}</p>
            <ul className="mt-3">
              <li>{link(t("footer.faq"), withLocale("/support/faq", locale))}</li>
              <li>
                {/* Chưa có link — SSO ACM/AAP ở R4 (mục mờ, giữ title giải thích). */}
                <span title={t("nav.signInSoon")} className="block py-1 text-sm text-neutral-400">
                  {t("footer.acmAap")}
                </span>
              </li>
              <li>{link(t("footer.privacy"), withLocale("/privacy", locale))}</li>
              <li>{link(t("footer.terms"), withLocale("/terms", locale))}</li>
              <li>{link(t("footer.cookies"), withLocale("/cookies", locale))}</li>
              <li>
                <button
                  type="button"
                  onClick={() => setCookieOpen(true)}
                  className="block py-1 text-left text-sm text-neutral-500 hover:text-ink"
                >
                  {t("footer.cookieSettings")}
                </button>
              </li>
            </ul>
          </nav>

          {/* Liên hệ: ContactInfo + form nhận tin + market selector */}
          <div className="border-t border-divider pt-8 md:col-span-2 lg:col-span-6">
            <div className="flex flex-wrap gap-8">
              <div className="min-w-60 flex-1">
                <p className={COL_TITLE}>{t("footer.contact")}</p>
                <div className="mt-3">
                  <ContactInfo />
                </div>
              </div>
              <form onSubmit={submitNewsletter} className="min-w-80 flex-1">
                <label htmlFor="footer-newsletter" className={COL_TITLE}>
                  {t("footer.newsletter")}
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    id="footer-newsletter"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("footer.newsletterPlaceholder")}
                    className="h-11 min-w-50 flex-1 rounded-md border border-outline bg-white px-3.5 text-base text-ink placeholder:text-neutral-400"
                  />
                  <button
                    type="submit"
                    disabled={newsState === "sending" || newsState === "done"}
                    className="h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {t("footer.newsletterButton")}
                  </button>
                </div>
                {newsState === "done" && <p className="mt-2 text-sm text-ink">{t("footer.newsletterDone")}</p>}
                {newsState === "error" && (
                  <p role="alert" className="mt-2 text-sm text-brand">
                    {t("footer.newsletterError")}
                  </p>
                )}
              </form>
              <div className="min-w-55 flex-1">
                <p className={COL_TITLE}>{t("footer.market")}</p>
                <ul className="mt-3">
                  {MARKETS.map((m) => (
                    <li key={m.key}>
                      <a
                        href={m.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={LINK_CLS}
                      >
                        {t(m.key)}
                      </a>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
                  className="mt-3 rounded-full border border-outline bg-white px-3 py-1.5 text-[13px] font-semibold text-ink hover:border-ink"
                >
                  {locale === "vi" ? "English" : "Tiếng Việt"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Thanh cuối */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-6 text-[13px] leading-5 text-neutral-500">
          <p>
            © {year} AWING. {t("footer.allRights")}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href={withLocale("/privacy", locale)} className="hover:text-ink">
              {t("footer.privacy")}
            </Link>
            <Link href={withLocale("/terms", locale)} className="hover:text-ink">
              {t("footer.terms")}
            </Link>
            <button type="button" onClick={() => setCookieOpen(true)} className="hover:text-ink">
              {t("footer.cookieSettings")}
            </button>
            <Link href={withLocale("/support/faq", locale)} className="hover:text-ink">
              {t("footer.faq")}
            </Link>
          </div>
        </div>
      </div>
      <Modal open={cookieOpen} onClose={() => setCookieOpen(false)} title={t("footer.cookieTitle")}>
        <p>{t("footer.cookieBody")}</p>
      </Modal>
    </footer>
  );
}
