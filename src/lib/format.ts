// Định dạng ngày theo locale (vi: 10/12/2026 dạng chữ, en: December 10, 2026).
// Ngày không hợp lệ thì trả chuỗi gốc (không crash trang).
import type { Locale } from "./i18n";

export function formatDate(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

// Ngày + giờ theo locale (vi: 02/12/2026 09:14, en: Dec 2, 2026, 9:14 AM).
// Ngày không hợp lệ thì trả chuỗi gốc (không crash trang).
export function formatDateTime(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

// "Hôm nay" — tách ra module riêng vì lint rule react-hooks/purity cấm gọi
// Date.now()/new Date() trực tiếp trong thân component (kể cả server
// component, nơi mỗi request chỉ render một lần nên giá trị là ổn định).
export function nowMs(): number {
  return Date.now();
}

export function todayIso(): string {
  // Ngày theo giờ Việt Nam (Asia/Ho_Chi_Minh), không phải UTC — so sánh
  // deadline/hạn chót quanh nửa đêm giờ VN lệch vài giờ nếu dùng UTC.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Số có dấu phân tách hàng nghìn theo locale (vi: 1.234.567, en: 1,234,567). */
export function formatNumber(value: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

/** Số gọn cho trục biểu đồ / nhãn (1,2 nghìn; 3,4 triệu) theo locale. */
export function formatCompact(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Chỉ số case study (Strapi chỉ có metricValue:number + metricLabel:string,
 * chưa có field đơn vị). Quy ước nhập ở CMS để giữ đúng đơn vị mà không đổi
 * schema (đổi schema = rebuild Strapi):
 *   metricLabel = "<mẫu hiển thị>|<nhãn>", trong mẫu `{v}` là chỗ đặt số.
 *   vd: "{v}%|tăng Brand Recall" → "340%" + "tăng Brand Recall"
 *       "{v} triệu|lượt cài app mới" → "2,4 triệu" + "lượt cài app mới"
 *       "₫{v}B|giá trị giao dịch" → "₫18B" + "giá trị giao dịch"
 * Không có "|" (label cũ) thì hiện số thuần + nguyên label. Số nguyên hiện
 * 0 chữ số lẻ, số thập phân hiện tối đa 2 (2,4 không bị làm tròn thành 2).
 */
export function formatMetric(
  value: number,
  rawLabel: string,
  locale: Locale,
): { display: string; label: string } {
  const num = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
  const idx = rawLabel.indexOf("|");
  if (idx > 0) {
    const pattern = rawLabel.slice(0, idx).trim();
    if (pattern.includes("{v}")) {
      return { display: pattern.replace("{v}", num), label: rawLabel.slice(idx + 1).trim() };
    }
  }
  return { display: num, label: rawLabel };
}
