import { NextResponse, type NextRequest } from "next/server";
import { fetchArticleBySlug } from "@/lib/strapi";
import type { Locale } from "@/lib/i18n";

/**
 * GET /api/methodology?locale=vi — bài methodology từ CMS Strapi.
 * Giữ đúng pattern cũ (trang methodology R2-2): fetchArticleBySlug với
 * "force-cache" + cacheTag strapi:articles — nội dung công khai, không
 * theo tier, nên dùng chung cache Strapi (xem §8.1 mục 5). Trả
 * { article: null } khi CMS không có bài (client fallback tĩnh).
 */
export async function GET(request: NextRequest) {
  const locale = (request.nextUrl.searchParams.get("locale") ?? "vi") as Locale;
  try {
    const article = await fetchArticleBySlug(locale, "methodology", "force-cache");
    return NextResponse.json({ article });
  } catch {
    return NextResponse.json({ article: null });
  }
}
