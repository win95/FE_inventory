// Trang Data — Phương pháp (R2-2, FE 60).
//
// Thử đọc từ CMS trước (Article slug "methodology"); CMS chưa có bài
// (đã kiểm tra seed Strapi 2026-12-01) thì dùng nội dung tĩnh từ khung
// dữ liệu §6 — nguồn ghi rõ ở cuối trang. Server component, không cần
// JS phía client.

import { METHODOLOGY_CONTENT } from "@/lib/data/methodology-content";
import { translate, type Locale } from "@/lib/i18n";
import { fetchArticleBySlug } from "@/lib/strapi";

export default async function MethodologyPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const article = await fetchArticleBySlug(loc, "methodology", "force-cache").catch(
    () => null,
  );
  const content = METHODOLOGY_CONTENT[loc];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
        {translate(loc, "data.methodologyTitle")}
      </h1>
      <p className="mt-2 text-gray-600">{translate(loc, "data.methodologySubtitle")}</p>

      {article ? (
        <article className="mt-6">
          <h2 className="text-xl font-semibold text-gray-900">{article.title}</h2>
          {article.content
            .split(/\n\s*\n/)
            .map((para, i) => (
              <p key={i} className="mt-3 leading-relaxed text-gray-700">
                {para}
              </p>
            ))}
          <p className="mt-6 text-xs text-gray-500">CMS · {article.slug}</p>
        </article>
      ) : (
        <>
          <p className="mt-6 leading-relaxed text-gray-700">{content.intro}</p>
          {content.sections.map((section) => (
            <section key={section.heading} className="mt-8">
              <h2 className="text-xl font-semibold text-gray-900">{section.heading}</h2>
              {section.paragraphs.map((para, i) => (
                <p key={i} className="mt-3 leading-relaxed text-gray-700">
                  {para}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-gray-700">
                  {section.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              ) : null}
              {section.table ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">{section.heading}</caption>
                    <thead>
                      <tr className="border-b border-gray-200">
                        {section.table.columns.map((col) => (
                          <th
                            key={col}
                            scope="col"
                            className="px-2 py-2 text-left text-gray-600"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, r) => (
                        <tr key={r} className="border-b border-gray-100 align-top">
                          {row.map((cell, c) => (
                            <td
                              key={c}
                              className={`px-2 py-2 ${c === 0 ? "font-medium text-gray-900" : "text-gray-700"}`}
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
          <p className="mt-8 border-t border-gray-200 pt-4 text-xs text-gray-500">
            {content.sourceNote}
          </p>
        </>
      )}
    </main>
  );
}
