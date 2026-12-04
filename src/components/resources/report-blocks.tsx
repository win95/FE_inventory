// Khung render report story (template 15, Đợt 2 FE v1) — map dynamic zone
// `blocks` của resource type=report sang các chương.
//
// QUY ƯỚC PHÂN CHƯƠNG (ghi rõ để admin + coordinator cùng hiểu):
// - Đi theo thứ tự DZ: block trước block-moments/chart đầu tiên → chương 01,
//   block sau → chương 04. Block-moments đầu tiên → chương 02 (picker),
//   block-chart đầu tiên → chương 03 (biểu đồ %). Moments/chart thứ 2 trở
//   đi bị bỏ qua (mỗi report story chỉ có 1 picker + 1 biểu đồ).
// - Tiêu đề chương: lấy từ field `title` của block-moments/block-chart; với
//   chương 01/04, tiêu đề là dòng `## ...` trong block-rich-text (RichText
//   render thành h2) — không có thì chỉ còn nhãn "Chương 0X".
// - Block lạ / chưa map được thì bỏ qua lặng (mapStrapiBlocks đã warn ở dev).
// - Dữ liệu blocks đọc qua strapiBySlug + deepPopulate ở đây (KHÔNG sửa
//   src/lib/strapi.ts): fetchResourceBySlug chưa populate blocks/cover/file.
//   Khi coordinator mở rộng fetchResourceBySlug + mapStrapiBlocks thì dời
//   fetchReportRaw / map moments-chart vào đó và bỏ helper này.
import Link from "next/link";
import Image from "next/image";
import RichText from "@/components/RichText";
import type { Block } from "@/lib/blocks";
import { translate, type Locale } from "@/lib/i18n";
import { cmsImageSrc, mapStrapiBlocks, strapiBySlug, strapiMediaUrl, type StrapiDzBlock } from "@/lib/strapi";

export interface StrapiReportRaw {
  title?: string;
  slug?: string;
  summary?: string;
  type?: string;
  industry?: string;
  publishedDate?: string | null;
  content?: string;
  product?: { slug?: string } | null;
  cover?: { url?: string; alternativeText?: string } | null;
  file?: { url?: string; name?: string } | null;
  blocks?: StrapiDzBlock[];
}

export interface ReportMoment {
  time: string;
  name: string;
  where: string;
  text: string;
  imageUrl: string | null;
}

export interface ReportMoments {
  title: string;
  moments: ReportMoment[];
}

export interface ReportChartBar {
  label: string;
  percent: number;
}

export interface ReportChart {
  title: string;
  note: string;
  bars: ReportChartBar[];
}

export interface ParsedReportBlocks {
  intro: Block[];
  moments: ReportMoments | null;
  chart: ReportChart | null;
  tail: Block[];
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}

/** Đọc 1 report kèm blocks/cover/file. Lỗi (vd. Strapi chưa nhận schema
 * blocks mới) thì trả null để trang render khung trống thay vì 500. */
export async function fetchReportRaw(locale: Locale, slug: string): Promise<StrapiReportRaw | null> {
  try {
    return await strapiBySlug<StrapiReportRaw>("resources", slug, {
      locale,
      populate: "product,cover,file",
      deepPopulate: ["blocks"],
      tag: "strapi:resources",
      cache: "force-cache",
    });
  } catch {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[resources] Không đọc được blocks của report ${slug} — render khung trống.`);
    }
    return null;
  }
}

export function reportCoverUrl(raw: StrapiReportRaw | null): { src: string; alt: string } | null {
  const src = strapiMediaUrl(raw?.cover?.url);
  if (!src) return null;
  return { src, alt: raw?.cover?.alternativeText ?? "" };
}

export function reportFileUrl(raw: StrapiReportRaw | null): string | null {
  return strapiMediaUrl(raw?.file?.url);
}

function parseMoments(b: StrapiDzBlock): ReportMoments | null {
  const moments = (Array.isArray(b.moments) ? b.moments : [])
    .map((m) => {
      const o = asRecord(m);
      const image = asRecord(o.image);
      return {
        time: asStr(o.time),
        name: asStr(o.name),
        where: asStr(o.where),
        text: asStr(o.text),
        // URL cho next/image, xử lý ở parse (server) để MomentPicker
        // (client) nhận chuỗi ổn định — xem ghi chú ở block-media trong
        // mapStrapiBlocks (src/lib/strapi.ts).
        imageUrl: cmsImageSrc(typeof image.url === "string" ? image.url : null),
      } satisfies ReportMoment;
    })
    .filter((m) => m.time !== "" || m.name !== "");
  if (moments.length === 0) return null;
  return { title: asStr(b.title), moments };
}

function parseChart(b: StrapiDzBlock): ReportChart | null {
  const bars = (Array.isArray(b.bars) ? b.bars : [])
    .map((x) => {
      const o = asRecord(x);
      const percent = typeof o.percent === "number" && Number.isFinite(o.percent) ? o.percent : NaN;
      return { label: asStr(o.label), percent } satisfies ReportChartBar;
    })
    .filter((x) => x.label !== "" && !Number.isNaN(x.percent));
  if (bars.length === 0) return null;
  return { title: asStr(b.title), note: asStr(b.note), bars };
}

export function parseReportBlocks(dz: StrapiDzBlock[] | undefined): ParsedReportBlocks {
  const out: ParsedReportBlocks = { intro: [], moments: null, chart: null, tail: [] };
  if (!Array.isArray(dz)) return out;
  let pastMarker = false;
  for (const b of dz) {
    const c = b.__component ?? "";
    if (c === "blocks.block-moments") {
      pastMarker = true;
      if (!out.moments) out.moments = parseMoments(b);
      continue;
    }
    if (c === "blocks.block-chart") {
      pastMarker = true;
      if (!out.chart) out.chart = parseChart(b);
      continue;
    }
    const mapped = mapStrapiBlocks([b]);
    (pastMarker ? out.tail : out.intro).push(...mapped);
  }
  return out;
}

/** Stats block đầu tiên trong DZ — dùng cho strip 3 số ở featured hub. */
export function extractFirstStats(dz: StrapiDzBlock[] | undefined): { label: string; value: string }[] | null {
  if (!Array.isArray(dz)) return null;
  for (const b of dz) {
    if (b.__component !== "blocks.block-stats") continue;
    const items = (Array.isArray(b.items) ? b.items : [])
      .map((x) => {
        const o = asRecord(x);
        return { label: asStr(o.label), value: asStr(o.value) };
      })
      .filter((x) => x.label !== "" || x.value !== "");
    return items.length > 0 ? items : null;
  }
  return null;
}

/** Dải số liệu lớn (template 05/15): giá trị 32px + nhãn nhỏ bên dưới. */
export function StatsStrip({ items }: { items: { label: string; value: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-6">
      {items.map((item) => (
        <div key={`${item.label}-${item.value}`} className="flex flex-col">
          <span className="text-[32px] leading-10 font-extrabold text-ink">{item.value}</span>
          <span className="max-w-45 text-[13px] leading-[18px] text-neutral-500">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function ChapterLabel({ n, interactive, locale }: { n: number; interactive?: boolean; locale: Locale }) {
  return (
    <p className="text-xs leading-5 font-bold tracking-[0.1em] text-neutral-500 uppercase">
      {translate(locale, "res.reportChapter", { n: String(n).padStart(2, "0") })}
      {interactive ? ` · ${translate(locale, "res.reportChapterInteractive")}` : ""}
    </p>
  );
}

export function ChapterEmpty({ hint, locale }: { hint: string; locale: Locale }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-5 py-6 text-center">
      <p className="text-[15px] leading-6 text-ink">{translate(locale, "res.reportChapterEmpty")}</p>
      <p className="mt-1 text-sm leading-5 text-neutral-500">
        {translate(locale, "res.reportChapterEmptyHint", { hint })}
      </p>
    </div>
  );
}

/** Render 1 block DZ đã map, theo style report story (khác BlocksBare). */
function StoryBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "rich-text":
      return <RichText text={block.text} />;
    case "stats":
      return <StatsStrip items={block.items} />;
    case "media":
      // block.src đã qua cmsImageSrc ở mapStrapiBlocks (xem src/lib/strapi.ts).
      return (
        <figure className="max-w-3xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl">
            <Image src={block.src} alt={block.alt} fill sizes="(min-width: 1024px) 48rem, 100vw" className="object-cover" />
          </div>
          {block.caption ? <figcaption className="mt-2 text-sm text-neutral-500">{block.caption}</figcaption> : null}
        </figure>
      );
    case "cta":
      return (
        <div className="max-w-3xl rounded-xl border border-border bg-surface p-6">
          <h3 className="text-xl leading-7 font-bold text-ink">{block.title}</h3>
          {block.description ? <p className="mt-2 text-[15px] leading-6 text-neutral-500">{block.description}</p> : null}
          <p className="mt-4">
            <Link href={block.ctaHref} className="text-[15px] font-bold text-brand hover:underline">
              {block.ctaLabel} →
            </Link>
          </p>
        </div>
      );
    case "hero":
      return (
        <div className="max-w-3xl">
          {block.eyebrow ? (
            <p className="text-xs leading-5 font-bold tracking-[0.1em] text-neutral-500 uppercase">{block.eyebrow}</p>
          ) : null}
          <h2 className="mt-1 text-2xl leading-8 font-bold text-ink">{block.title}</h2>
          {block.subtitle ? <p className="mt-2 text-base leading-6 text-neutral-500">{block.subtitle}</p> : null}
        </div>
      );
    default:
      return null;
  }
}

export function StoryBlocks({ blocks }: { blocks: Block[] }) {
  if (blocks.length === 0) return null;
  return (
    <div className="flex flex-col gap-6">
      {blocks.map((block, i) => (
        <StoryBlock key={i} block={block} />
      ))}
    </div>
  );
}
