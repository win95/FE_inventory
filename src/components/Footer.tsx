// Footer R1-2 (FE 18, Docs §4.4): 5 cột — Thương hiệu | Sản phẩm | Dữ
// liệu & Tài nguyên | Công ty + Hỗ trợ | Liên hệ (văn phòng, form nhận
// tin, thị trường). Mọi mục đều là link tới trang đã có thật (R1-3/R1-4);
// 3 mục Data chưa có trang ở R1 đã gỡ (thuộc R2). Form nhận tin gửi POST
// /api/newsletter (lưu email, double opt-in ở BE 17 / R1-4). Link mạng xã
// hội (FE 48, SOC.01) lấy từ single Global trong Strapi — có URL trong CMS
// thì là link thật, chưa có thì hiện mờ. Ẩn trên /advertisers như trang mẫu
// Figma và trên /network/embed (trang nhúng không chrome, FE 57).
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
    href ? <Link href={href}>{label}</Link> : <span title={t("nav.noDestination")}>{label}</span>;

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
    <footer className="border-t px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p>AWING</p>
          <p>{t("footer.about")}</p>
          <div>
            {socials.length > 0
              ? socials.map((s) => (
                  <a
                    key={s.platform}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {SOCIAL_LABELS[s.platform] ?? s.platform}
                  </a>
                ))
              : SOCIALS.map((name) => (
                  <span key={name} title={t("footer.socialSoon")}>
                    {name}
                  </span>
                ))}
          </div>
        </div>

        <nav aria-label={t("footer.products")}>
          <p>{t("footer.products")}</p>
          <ul>
            {PRODUCTS.map((product) => (
              <li key={product.slug}>{link(product.name, withLocale(`/products/${product.slug}`, locale))}</li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t("footer.dataResources")}>
          <p>{t("footer.dataResources")}</p>
          <ul>
            {/* Data: chỉ Bản đồ nhiệt có trang ở R1; 3 mục còn lại thuộc R2. */}
            <li>{link(t("nav.dataHeatmap"), withLocale("/network?view=heatmap", locale))}</li>
            <li>{link(t("nav.resReports"), withLocale("/resources?type=report", locale))}</li>
            <li>{link(t("nav.resPapers"), withLocale("/resources?type=paper", locale))}</li>
            <li>{link(t("nav.resCaseStudies"), withLocale("/resources?type=case-study", locale))}</li>
            <li>{link(t("nav.resEvents"), withLocale("/events", locale))}</li>
            <li>{link(t("nav.resNews"), withLocale("/news", locale))}</li>
          </ul>
        </nav>

        <div>
          <nav aria-label={t("footer.company")}>
            <p>{t("footer.company")}</p>
            <ul>
              <li>{link(t("nav.compAbout"), withLocale("/about", locale))}</li>
              <li>{link(t("nav.compPartners"), withLocale("/partners", locale))}</li>
              <li>{link(t("nav.compCustomers"), withLocale("/customers", locale))}</li>
              <li>{link(t("nav.compInvestors"), withLocale("/investors", locale))}</li>
              <li>{link(t("nav.compCareers"), withLocale("/careers", locale))}</li>
              <li>{link(t("nav.compContact"), withLocale("/contact", locale))}</li>
            </ul>
          </nav>
          <nav aria-label={t("footer.support")}>
            <p>{t("footer.support")}</p>
            <ul>
              <li>{link(t("footer.faq"), withLocale("/faq", locale))}</li>
              <li>{link(t("footer.privacy"), withLocale("/privacy", locale))}</li>
              <li>{link(t("footer.terms"), withLocale("/terms", locale))}</li>
              <li>{link(t("footer.cookies"), withLocale("/cookies", locale))}</li>
              <li>
                <button type="button" onClick={() => setCookieOpen(true)}>
                  {t("footer.cookieSettings")}
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <div>
          <p>{t("footer.contact")}</p>
          <ContactInfo />
          <form onSubmit={submitNewsletter}>
            <label htmlFor="footer-newsletter">{t("footer.newsletter")}</label>
            <div>
              <input
                id="footer-newsletter"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("footer.newsletterPlaceholder")}
              />
              <button type="submit" disabled={newsState === "sending" || newsState === "done"}>
                {t("footer.newsletterButton")}
              </button>
            </div>
            {newsState === "done" && <p>{t("footer.newsletterDone")}</p>}
            {newsState === "error" && (
              <p role="alert">{t("footer.newsletterError")}</p>
            )}
          </form>
          <p>{t("footer.market")}</p>
          <span>awing.vn</span>{" "}
          <button type="button" onClick={() => setLocale(locale === "vi" ? "en" : "vi")}>
            {locale === "vi" ? "English" : "Tiếng Việt"}
          </button>
        </div>
      </div>
      <p>© {year} AWING</p>
      <Modal open={cookieOpen} onClose={() => setCookieOpen(false)} title={t("footer.cookieTitle")}>
        <p>{t("footer.cookieBody")}</p>
      </Modal>
    </footer>
  );
}
