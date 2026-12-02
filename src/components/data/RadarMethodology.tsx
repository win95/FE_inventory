// Methodology trong trang /data Radar — giữ logic trang methodology cũ
// (R2-2, FE 60): thử CMS fetchArticleBySlug("methodology") qua route
// /api/methodology trước, fallback nội dung tĩnh khung §6 (đã dịch).
// Bài CMS render như trang cũ: content chia đoạn theo dòng trống +
// dòng "CMS · slug". Trình bày lại trong dark theme.

"use client";

import { useEffect, useState } from "react";
import type { CmsArticle } from "@/lib/types";
import { METHODOLOGY_CONTENT } from "@/lib/data/methodology-content";
import { useLocale } from "../LocaleProvider";

export default function RadarMethodology() {
  const { locale, t } = useLocale();
  const [article, setArticle] = useState<CmsArticle | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/methodology?locale=${locale}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data: { article: CmsArticle | null } = await res.json();
          if (!cancelled) setArticle(data.article);
        }
      } catch {
        // CMS lỗi → fallback tĩnh.
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const content = METHODOLOGY_CONTENT[locale];

  if (!loaded) return <p className="p-4 text-sm text-neutral-400">{t("data.loading")}</p>;

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-xl font-bold text-neutral-100">{t("data.methodologyTitle")}</h1>
      <p className="mt-2 text-sm text-neutral-400">{t("data.methodologySubtitle")}</p>

      {article ? (
        <article className="mt-6">
          <h2 className="text-lg font-semibold text-neutral-100">{article.title}</h2>
          {article.content.split(/\n\s*\n/).map((para, i) => (
            <p key={i} className="mt-3 text-sm leading-relaxed text-neutral-300">
              {para}
            </p>
          ))}
          <p className="mt-6 text-xs text-neutral-500">CMS · {article.slug}</p>
        </article>
      ) : (
        <>
          <p className="mt-6 text-sm leading-relaxed text-neutral-300">{content.intro}</p>
          {content.sections.map((s) => (
            <section key={s.heading} className="mt-6">
              <h2 className="text-base font-semibold text-neutral-100">{s.heading}</h2>
              {s.paragraphs.map((para, i) => (
                <p key={i} className="mt-2 text-sm leading-relaxed text-neutral-300">
                  {para}
                </p>
              ))}
              {s.bullets ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-300">
                  {s.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              ) : null}
              {s.table ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">{s.heading}</caption>
                    <thead>
                      <tr className="border-b border-neutral-700">
                        {s.table.columns.map((col) => (
                          <th
                            key={col}
                            scope="col"
                            className="px-2 py-2 text-left text-neutral-400"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {s.table.rows.map((row, r) => (
                        <tr key={r} className="border-b border-neutral-800 align-top">
                          {row.map((cell, c) => (
                            <td
                              key={c}
                              className={`px-2 py-2 ${c === 0 ? "font-medium text-neutral-100" : "text-neutral-300"}`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ))}
          <p className="mt-8 border-t border-neutral-800 pt-3 text-xs text-neutral-500">
            {content.sourceNote}
          </p>
        </>
      )}
    </div>
  );
}
