// Kiểu dữ liệu khớp với thiết kế API trong Plan AWING (§6–§7).
// Đây là kiểu tạm thời ở phía Frontend: nguồn sự thật là schema Pydantic
// của backend FastAPI — khi backend có OpenAPI, sinh lại kiểu TypeScript
// từ OpenAPI đó và thay file này. Không có dữ liệu mẫu ở đây.
//
// R2-2: các kiểu của API R1 đã xóa (NetworkStats, CoverageResponse,
// SuggestResponse + kiểu con) đã gỡ cùng lúc với BE xóa endpoint
// (r2 b5716411). Số liệu mạng lưới giờ lấy từ Data API v1, kiểu ở
// src/lib/data-api.ts.

export interface CaseStudy {
  title: string;
  /** Slug mới thêm R1-4 (backfill 23/11) — link tới /case-studies/[slug]. */
  slug: string;
  industry: string;
  metricLabel: string;
  metricValue: number | null;
  /** Mô tả ngắn hiển thị dưới headline (Strapi summary). */
  summary?: string | null;
  /** URL tuyệt đối của ảnh cover (Strapi media); null thì dùng khối màu. */
  coverUrl?: string | null;
}

export interface LeadPayload {
  name: string;
  email: string;
  phone: string;
  message: string;
}

// Lead form R1-2 (LEAD-01, Docs §6.2): trường bắt buộc + tùy chọn + ẩn.
// Gửi qua POST /api/leads (mở rộng, BE 11); phone phải E.164 (+84...).
export interface LeadSubmitPayload {
  name: string;
  email: string;
  phone: string;
  company: string;
  industry?: string;
  brand?: string;
  regions?: string[];
  notes?: string;
  message?: string;
  consentContact: boolean;
  consentMarketing: boolean;
  turnstileToken?: string | null;
  utm?: Record<string, string>;
  source?: string;
  language?: string;
  market?: string;
}

export interface LeadSubmitResponse {
  leadId: number;
  otpSent: boolean;
}

export interface OtpVerifyResponse {
  verified: boolean;
  leadToken: string;
}

export interface LeadProfilePayload {
  industry?: string;
  brand?: string;
  regions?: string[];
  notes?: string;
  consentMarketing?: boolean;
}

export interface NewsletterPayload {
  email: string;
  locale?: string;
}

export interface ContactPayload {
  type: string;
  name: string;
  email: string;
  phone: string;
  message: string;
}

export type LoadState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "empty" }
  | { status: "error"; message: string }
  | { status: "no-backend" };

// --- Nội dung CMS từ Strapi (R1-3/R1-4) -----------------------------------
// Kiểu đã map từ Strapi REST (xem src/lib/strapi.ts). Tên/slogan sản phẩm
// và solution giữ nguyên tiếng Anh ở cả 2 locale (theo Figma); các trường
// mô tả dịch theo locale. Richtext Strapi ở project này là string thuần
// (đoạn cách nhau bằng dòng trống), không phải Blocks JSON.

import type { ProductColor } from "./product-theme";

export type ProductColorKey = ProductColor;

export interface CmsSolutionSummary {
  name: string;
  slug: string;
  summary: string;
}

export interface CmsProduct {
  name: string;
  slug: string;
  tagline: string;
  goal: string;
  description: string;
  color: ProductColorKey;
  order: number;
  coverUrl: string | null;
  /** Solutions của sản phẩm (relation, đã populate). */
  solutions: CmsSolutionSummary[];
  blocks: import("@/lib/blocks").Block[];
}

export interface CmsSolution {
  name: string;
  slug: string;
  summary: string;
  productSlug: string;
  productName: string;
  blocks: import("@/lib/blocks").Block[];
}

export type AdFormatType = "video" | "banner" | "text";

export interface CmsAdFormat {
  name: string;
  slug: string;
  description: string;
  /** Loại định dạng (BE 5: trường formatType mới trên Strapi). */
  formatType: AdFormatType;
  durationSeconds: number | null;
  metricLabel: string;
  metricValue: number | null;
  solutionSlug: string | null;
  solutionName: string | null;
}

export interface CmsResource {
  title: string;
  slug: string;
  summary: string;
  type: string;
  /** Ngành — trường mới thêm R1-4 (backfill 23/11) để lọc ở /resources. */
  industry: string | null;
  /** Sản phẩm liên quan — trường mới (RES-01: lọc theo sản phẩm). */
  productSlug: string | null;
  /** Ảnh bìa (populate cover ở fetchResources, Đợt 2) — null khi chưa có. */
  coverUrl: string | null;
  publishedDate: string | null;
  /** Nội dung đầy đủ (richtext dạng string). */
  content: string;
}

export interface CmsEventAgendaItem {
  time: string;
  title: string;
}

export interface CmsEventSpeaker {
  name: string;
  role: string;
  company: string;
}

export interface CmsEvent {
  title: string;
  slug: string;
  /** Tóm tắt = đoạn đầu của description (schema Event không có summary). */
  summary: string;
  /** Mô tả đầy đủ (richtext dạng string). */
  content: string;
  startDate: string | null;
  endDate: string | null;
  mode: string | null;
  /** Thị trường (enum vn/global/id/th) — dùng cho filter market ở /events. */
  market: string | null;
  location: string | null;
  agenda: CmsEventAgendaItem[];
  speakers: CmsEventSpeaker[];
  /** Slide sau sự kiện — trường mới (EVT-02), file đính kèm. */
  slides: { url: string; name: string }[];
  /** Video ghi hình sau sự kiện — trường mới (EVT-02). */
  videoUrl: string | null;
}

export interface CmsArticle {
  title: string;
  slug: string;
  /** Tóm tắt = đoạn đầu của content (schema Article không có summary). */
  summary: string;
  /** Nội dung đầy đủ (richtext dạng string). */
  content: string;
  publishedDate: string | null;
  category: string | null;
  /** Ảnh cover (media Strapi) — dùng cho bài nổi bật ở /news; null khi chưa có ảnh. */
  coverUrl: string | null;
  /** Tags — trường mới để lọc đa nhãn (hiện chỉ có category). */
  tags: string[];
}

export interface CmsJob {
  title: string;
  slug: string;
  description: string;
  requirements: string;
  department: string;
  location: string;
  type: string;
  deadline: string | null;
  /** Quyền lợi (B1 FE v1): repeatable component shared.job-benefit-item,
   * mỗi mục 1 dòng text; rỗng thì section Benefits ẩn. */
  benefits: string[];
}

export interface CmsPartner {
  name: string;
  slug: string;
  description: string;
  category: string;
  website: string | null;
  /** Chỉ hiển thị logo khi consent=true (FE 39). */
  consent: boolean;
}

export interface CmsCaseStudyLink {
  slug: string;
  title: string;
  metricLabel: string;
  metricValue: number | null;
}

export interface CmsCustomer {
  name: string;
  slug: string;
  industry: string;
  testimonial: string;
  consent: boolean;
  caseStudy: CmsCaseStudyLink | null;
}

export interface CmsFaq {
  slug: string;
  question: string;
  answer: string;
  category: string;
  order: number;
}

export interface CmsHowItWorksStep {
  stepTitle: string;
  stepText: string;
}

export interface CmsHome {
  heroTitle: string;
  heroSubtitle: string;
  statsNote: string;
  howItWorks: CmsHowItWorksStep[];
}

export interface CmsSnapshotMetric {
  id: string;
  value: number;
  label: string;
  trend: string | null;
}

export interface CmsDataSnapshot {
  snapshotDate: string | null;
  note: string;
  metrics: CmsSnapshotMetric[];
}

export interface CmsSocialLink {
  platform: string;
  url: string;
}

/** Văn phòng trong Global (footer) — component shared.office. */
export interface CmsOffice {
  city: string;
  address: string | null;
  phone: string | null;
}

/** Single Global (FE 48, SOC.01): tên site, email liên hệ, link mạng xã hội. */
export interface CmsGlobal {
  siteName: string;
  contactEmail: string;
  /** Hotline footer — trường mới (Figma Make 11/2026). */
  hotline: string;
  socialLinks: CmsSocialLink[];
  /** Văn phòng footer — trường mới (Figma Make 11/2026). */
  offices: CmsOffice[];
}

// ---- Tài khoản website (FE 67-68, R2-3) — khớp docs/r2-3-auth.md (BE) ----

/** User trong response login / session (BE JWT đã giải mã phía server). */
export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  accountType: string;
  leadId: number | null;
}

/** POST /v1/auth/login, POST /v1/accounts — trả kèm BE JWT 24h. */
export interface LoginResponse {
  user: SessionUser;
  token: string;
}

/** POST /v1/accounts — thêm cờ linked (đã convert từ trước). */
export interface AccountCreateResponse extends LoginResponse {
  linked: boolean;
}

/** GET /v1/me — hồ sơ tài khoản (Keycloak attributes là nguồn thật). */
export interface MeProfile {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  company: string | null;
  industry: string | null;
  brand: string | null;
  regions: string[];
  notes: string | null;
  authProvider: string;
  accountType: string;
  emailVerified: boolean | null;
  status: string;
  leadId: number | null;
  grants: { dimension: string; value: string; source: string; grantedAt: string }[];
}

/** PATCH /v1/me — chỉ gửi trường nào đổi (BE 42). */
export interface MePatchInput {
  name?: string | null;
  phone?: string | null;
  company?: string | null;
  industry?: string | null;
  brand?: string | null;
  regions?: string[];
  notes?: string | null;
  consentMarketing?: boolean;
}

/** GET /v1/me/views — view đã lưu (filters là dict JSON tự do, BE 41). */
export interface SavedView {
  id: number;
  name: string | null;
  filters: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface SavedViewsResponse {
  views: SavedView[];
  total: number;
  limit: number;
  offset: number;
}

/** GET /v1/me/history — lịch sử truy cập Data API (endpoint dạng /v1/...). */
export interface HistoryItem {
  endpoint: string;
  filters: Record<string, unknown>;
  viewedAt: string;
}

export interface HistoryResponse {
  history: HistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

/** GET /v1/me/documents — tài liệu đã xem/tải có gate. */
export interface AccountDocument {
  resourceType: string | null;
  resourceSlug: string | null;
  viewedAt: string;
}

export interface DocumentsResponse {
  documents: AccountDocument[];
  total: number;
  limit: number;
  offset: number;
}

/** GET /v1/auth/activate?token= — token hợp lệ trả email. */
export interface ActivationCheckResponse {
  email: string;
}

/** GET /v1/meta — danh sách chiều (tỉnh là nguồn cho form lead). */
export interface MetaProvince {
  code: string;
  label: string;
  region: string;
  venues: number;
}

export interface MetaResponse {
  asOf: string;
  dimensions: {
    provinces: MetaProvince[];
  };
}
