// Danh sách kết quả tìm kiếm (template 18) — mỗi dòng: kind · path, tiêu
// đề, tóm tắt, với vạch màu trái theo loại. Tab "all" nhóm kết quả theo
// loại (theo thứ tự TYPE_ORDER); tab đã lọc thì hiện danh sách phẳng.
// Path suy ra từ url + type của BE (BE trả url không tiền tố locale):
// solutions → "Giải pháp › {tên product}" (product lấy từ segment thứ 2
// của url /products/{product}/{slug}, viết hoa từng từ).
import Link from "next/link";
import { type SearchResultItem } from "@/lib/api";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";

const TYPE_KEYS: Record<string, DictKey> = {
  products: "search.typeProducts",
  solutions: "search.typeSolutions",
  resources: "search.typeResources",
  events: "search.typeEvents",
  news: "search.typeNews",
  jobs: "search.typeJobs",
};

const TYPE_ORDER = ["products", "solutions", "resources", "events", "news", "jobs"];

// Màu vạch trái theo loại (theo template: products/solutions cam,
// resources xám, events/network xanh).
const KIND_COLORS: Record<string, string> = {
  products: "#F36C02",
  solutions: "#F36C02",
  resources: "#8c8c8c",
  events: "#0F57EE",
  news: "#8c8c8c",
  jobs: "#0F57EE",
};

function prettify(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function pathFor(item: SearchResultItem, locale: Locale): string {
  const segments = item.url.split("/").filter(Boolean);
  if (item.type === "solutions") {
    const product = segments.length >= 2 ? prettify(segments[1]) : "";
    return product ? `${translate(locale, "search.typeSolutions")} › ${product}` : translate(locale, "search.typeSolutions");
  }
  const key = TYPE_KEYS[item.type];
  return key ? translate(locale, key) : item.type;
}

function ResultRow({ item, locale }: { item: SearchResultItem; locale: Locale }) {
  const kindKey = TYPE_KEYS[item.type];
  const kind = kindKey ? translate(locale, kindKey) : item.type;
  const hrefLocale = item.locale === "vi" || item.locale === "en" ? (item.locale as Locale) : locale;
  return (
    <li>
      <Link
        href={withLocale(item.url, hrefLocale)}
        className="flex gap-4 rounded-xl border border-border bg-white p-5 no-underline hover:border-brand"
      >
        <span
          aria-hidden="true"
          className="w-1.5 shrink-0 rounded-full"
          style={{ background: KIND_COLORS[item.type] ?? "#8c8c8c" }}
        />
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-bold tracking-wide text-neutral-500 uppercase">
            {kind} · {pathFor(item, locale)}
          </span>
          <span className="text-lg leading-7 font-bold text-ink">{item.title}</span>
          {item.summary ? <span className="text-[15px] leading-6 text-neutral-500">{item.summary}</span> : null}
        </span>
      </Link>
    </li>
  );
}

export default function SearchResults({
  results,
  tab,
  locale,
}: {
  results: SearchResultItem[];
  /** "all" → nhóm theo loại; tab khác → danh sách phẳng (đã lọc theo tab). */
  tab: string;
  locale: Locale;
}) {
  if (results.length === 0) return null;
  if (tab !== "all") {
    return (
      <ul className="flex list-none flex-col gap-2 p-0">
        {results.map((item) => (
          <ResultRow key={`${item.type}/${item.slug}/${item.locale}`} item={item} locale={locale} />
        ))}
      </ul>
    );
  }
  const groups = TYPE_ORDER.map((type) => ({
    type,
    items: results.filter((r) => r.type === type),
  })).filter((g) => g.items.length > 0);
  // Loại lạ (BE thêm type mới) vẫn hiện, sau các nhóm đã biết.
  const known = new Set(TYPE_ORDER);
  const extra = results.filter((r) => !known.has(r.type));
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.type} aria-label={translate(locale, TYPE_KEYS[g.type])} className="flex flex-col gap-2">
          <h2 className="text-sm font-bold tracking-wide text-neutral-500 uppercase">
            {translate(locale, TYPE_KEYS[g.type])} ({g.items.length})
          </h2>
          <ul className="flex list-none flex-col gap-2 p-0">
            {g.items.map((item) => (
              <ResultRow key={`${item.type}/${item.slug}/${item.locale}`} item={item} locale={locale} />
            ))}
          </ul>
        </section>
      ))}
      {extra.length > 0 && (
        <ul className="flex list-none flex-col gap-2 p-0">
          {extra.map((item) => (
            <ResultRow key={`${item.type}/${item.slug}/${item.locale}`} item={item} locale={locale} />
          ))}
        </ul>
      )}
    </div>
  );
}
