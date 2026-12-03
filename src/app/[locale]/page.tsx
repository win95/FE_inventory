// Home (template 01, Đợt 2 FE v1) — KHUNG theo template, không nội dung bịa.
//
// Thứ tự section theo template: Hero + product picker → Quick access →
// Dải số mạng lưới → 6 sản phẩm → Proof (case study) → Latest → CTA band.
// Dữ liệu lấy từ IA catalog (src/lib/products.ts) + Strapi qua fetcher
// đã có + snapshot Data API qua fetchSnapshotServer (guest). Strapi/BE
// lỗi hoặc trống thì trang vẫn dựng từ catalog + empty state gọn.
//
// Lưu ý: LeadForm của trang Home cũ KHÔNG còn ở đây — template 01 không
// có form; CTA "Talk to us" dẫn tới /contact (form nằm ở đó).
import type { Metadata } from "next";
import HomeCta from "@/components/home/HomeCta";
import HomeHero, { type HeroProductItem } from "@/components/home/HomeHero";
import HomeLatest, { type LatestItem } from "@/components/home/HomeLatest";
import HomeProducts from "@/components/home/HomeProducts";
import HomeProof from "@/components/home/HomeProof";
import HomeQuickAccess from "@/components/home/HomeQuickAccess";
import HomeSnapshot from "@/components/home/HomeSnapshot";
import { fetchSnapshotServer } from "@/lib/data-server";
import { formatDate } from "@/lib/format";
import { translate, withLocale, type DictKey, type Locale } from "@/lib/i18n";
import { PRODUCTS } from "@/lib/products";
import { getNowMs } from "@/lib/now";
import { pageMetadata } from "@/lib/seo";
import {
  cmsImageSrc,
  fetchArticles,
  fetchCaseStudies,
  fetchEvents,
  fetchHome,
  fetchProducts,
  fetchResources,
} from "@/lib/strapi";

const RESOURCE_TYPE_LABEL: Record<string, DictKey> = {
  report: "res.typeReport",
  paper: "res.typePaper",
  "case-study": "res.typeCaseStudy",
};

function byDateDesc(a: { date: string | null }, b: { date: string | null }) {
  return (b.date ?? "").localeCompare(a.date ?? "");
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/",
    title:
      loc === "en"
        ? "AWING — Connecting brands with real-world consumer moments"
        : "AWING — Kết nối thương hiệu với khoảnh khắc đời thực",
    // Mô tả tĩnh (không fetch Strapi ở đây — tránh gọi fetchHome 2 lần/request).
    description: translate(loc, "home.heroSubtitleFallback"),
  });
}

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const [home, cmsProducts, snapshot, caseStudies, articles, resources, events] = await Promise.all([
    fetchHome(loc, "force-cache").catch(() => null),
    fetchProducts(loc, "force-cache").catch(() => []),
    // Snapshot thật từ Data API (guest, no-store); lỗi/BE chưa chạy → null.
    fetchSnapshotServer(7),
    fetchCaseStudies(loc, "force-cache").catch(() => []),
    fetchArticles(loc, 3, "publishedDate:desc", "force-cache").catch(() => []),
    fetchResources(loc, 3, "publishedDate:desc", "force-cache").catch(() => []),
    fetchEvents(loc, 20, "startDate:desc", "force-cache").catch(() => []),
  ]);

  const cmsBySlug = new Map(cmsProducts.map((p) => [p.slug, p]));
  const heroProducts: HeroProductItem[] = PRODUCTS.map((product) => {
    const cms = cmsBySlug.get(product.slug);
    return {
      slug: product.slug,
      name: product.name,
      slogan: product.slogan,
      goal: product.goal,
      color: product.color,
      description: cms?.description ?? "",
      // cmsImageSrc chạy ở server (page) để HomeHero (client) nhận chuỗi ổn
      // định: gọi trong client sẽ lệch URL nội bộ/public khi có
      // STRAPI_INTERNAL_URL (xem ghi chú ở HeroProductItem.coverUrl).
      coverUrl: cmsImageSrc(cms?.coverUrl ?? null),
    };
  });

  // "Mới nhất": trộn loại nội dung (tài nguyên/báo cáo → tin tức → sự kiện)
  // thay vì sort ngày rồi cắt 3 — sự kiện có ngày tương lai (2027) luôn
  // thắng sort giảm dần nên trước đây cả 3 ô đều là sự kiện. Mỗi loại lấy 1
  // mục mới nhất; sự kiện lấy cái SẮP diễn gần nhất (không có thì cái đã
  // diễn ra gần nhất). Thiếu loại nào thì lấp bằng mục kế tiếp của loại còn
  // lại theo ngày mới nhất, tối đa 3 mục.
  const now = await getNowMs();
  type Entry = { date: string | null; item: LatestItem };
  const resourceEntries: Entry[] = resources.map((r) => ({
    date: r.publishedDate,
    item: {
      href: withLocale(`/resources/${r.slug}`, loc),
      kicker: r.type && RESOURCE_TYPE_LABEL[r.type] ? translate(loc, RESOURCE_TYPE_LABEL[r.type]) : "",
      title: r.title,
      meta: r.summary || formatDate(r.publishedDate, loc),
      coverUrl: r.coverUrl,
    },
  }));
  const articleEntries: Entry[] = articles.map((a) => ({
    date: a.publishedDate,
    item: {
      href: withLocale(`/news/${a.slug}`, loc),
      kicker: a.category ?? "",
      title: a.title,
      meta: a.summary || formatDate(a.publishedDate, loc),
      coverUrl: a.coverUrl,
    },
  }));
  const startMs = (e: { startDate: string | null }) => (e.startDate ? new Date(e.startDate).getTime() : 0);
  const upcomingEvents = events.filter((e) => startMs(e) >= now).sort((x, y) => startMs(x) - startMs(y));
  const pastEvents = events.filter((e) => startMs(e) < now).sort((x, y) => startMs(y) - startMs(x));
  const eventEntries: Entry[] = [...upcomingEvents, ...pastEvents].map((e) => ({
    date: e.startDate,
    item: {
      href: withLocale(`/events/${e.slug}`, loc),
      kicker: translate(loc, "events.title"),
      title: e.title,
      meta: e.summary || formatDate(e.startDate, loc),
      coverUrl: null,
    },
  }));
  const groups = [resourceEntries, articleEntries, eventEntries];
  const picked: Entry[] = groups.map((g) => g[0]).filter((e): e is Entry => Boolean(e));
  if (picked.length < 3) {
    const spare = groups.flatMap((g) => g.slice(1)).sort(byDateDesc);
    picked.push(...spare.slice(0, 3 - picked.length));
  }
  const latest: LatestItem[] = picked.map((entry) => entry.item);

  return (
    <main>
      <HomeHero
        locale={loc}
        title={home?.heroTitle || translate(loc, "home.heroTitleFallback")}
        subtitle={home?.heroSubtitle || translate(loc, "home.heroSubtitleFallback")}
        products={heroProducts}
      />
      <HomeQuickAccess locale={loc} />
      <HomeSnapshot locale={loc} snapshot={snapshot} statsNote={home?.statsNote ?? ""} />
      <HomeProducts locale={loc} cmsProducts={cmsProducts} />
      <HomeProof locale={loc} cases={caseStudies} />
      <HomeLatest locale={loc} items={latest} />
      <HomeCta locale={loc} />
    </main>
  );
}
