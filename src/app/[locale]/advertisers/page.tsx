// Trang Advertisers (R2-2) — gỡ hộp gợi ý chiến dịch sau khi BE xóa
// POST /api/suggest và SSE /api/events/stats (r2 b5716411). Giữ lại
// case study từ Strapi + các nút modal (xem chi tiết case study).
// Gợi ý theo dữ liệu mạng lưới giờ nằm ở trang Mạng lưới (/network?view=explorer).

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchCaseStudies } from "@/lib/api";
import type { CaseStudy } from "@/lib/types";
import AdvertiserAuthModal from "@/components/AdvertiserAuthModal";
import { useLocale } from "@/components/LocaleProvider";
import { withLocale } from "@/lib/i18n";

export default function AdvertisersPage() {
  const { locale, t } = useLocale();
  const [studies, setStudies] = useState<CaseStudy[]>([]);
  const [authTitle, setAuthTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchCaseStudies(locale)
      .then((data) => {
        if (!cancelled) setStudies(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{t("adv.title")}</h1>
      <p className="mt-2 text-gray-600">{t("adv.subtitle")}</p>
      <p className="mt-2">
        <Link
          href={withLocale("/network?view=explorer", locale)}
          className="text-sm font-medium text-green-700 underline underline-offset-2"
        >
          {t("nav.dataExplorer")} →
        </Link>
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-semibold text-gray-900">{t("adv.studiesTitle")}</h2>
        {studies.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">{t("adv.noStudies")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {studies.map((study) => (
              <li key={study.title}>
                <button
                  type="button"
                  onClick={() => setAuthTitle(t("adv.modalStudy", { name: study.title }))}
                  className="text-left text-green-700 underline underline-offset-2 hover:text-green-800"
                >
                  {study.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {authTitle && <AdvertiserAuthModal title={authTitle} onClose={() => setAuthTitle(null)} />}
    </main>
  );
}
