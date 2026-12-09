// Client cho Data API v1 (R2-2, FE 55–62) — gọi qua route handler
// /api/data/* (cùng origin), KHÔNG gọi thẳng BE từ trình duyệt.
//
// Xác thực (theo BFF): khách chưa đăng nhập = guest (không token);
// lead = token lead trong localStorage (gắn Authorization); account =
// cookie httpOnly `awing_session` — trình duyệt gửi kèm tự động, route
// handler /api/data đọc cookie phía server rồi gắn Bearer khi gọi BE.
// FE chỉ ẨN/HIỆN theo tầng (server đã enforce): nội dung bị khóa KHÔNG
// fetch (không gọi endpoint rồi giấu).
//
// Shape response = đúng BE `app/data_api/queries.py` (đọc 2026-12-01).
// Nhãn hiển thị lấy từ API (/v1/meta `metrics[].label`, /v1/snapshot
// `labels`, timeseries/breakdown `label`) — mapping nhãn ở MỘT chỗ
// duy nhất là phía server, FE không hardcode nhãn metric.

import { ApiError } from "./api";
import { getSession } from "./auth";
import { nowMs } from "./format";
import { LEAD_TOKEN_STORAGE_KEY } from "./lead-token";

export type DataTier = "guest" | "lead" | "account";

/** Tầng tối đa /v1 cho phép dùng (guest 30d, lead 90d, account 365d). */
export const TIER_MAX_DAYS: Record<DataTier, number> = {
  guest: 30,
  lead: 90,
  account: 365,
};

export interface DataAsOf {
  date: string | null;
  updated_at: string | null;
  /** Trạng thái ETL gần nhất: "ok" | "reconcile_failed" (BE mới có). */
  status?: string | null;
}

export interface SnapshotResponse {
  asOf: DataAsOf;
  window_days: number;
  from: string;
  to: string;
  /** Lượt xem — mở cho mọi tầng từ 2026-12-07. */
  views?: number;
  /** Địa điểm đã tạo tới cuối kỳ (mục 3 bảng chuẩn tran 2026-12-04). */
  places: number;
  places_prev: number | null;
  /** Đối tác distinct toàn cửa sổ — null khi cửa sổ ≠ 30/90/365. */
  partners: number | null;
  partners_prev: number | null;
  provinces_covered: number;
  provinces_total: number;
  growth_pct: number | null;
  per_day: number;
  /** = per_day / 1440 (mục 10: chế độ "phút" chỉ là phép chia hiển thị). */
  per_minute: number;
  labels: Record<string, string>;
  clamped?: boolean;
  note?: string;
}

export interface TimeseriesPoint {
  period: string;
  value: number;
  prev_value: number | null;
  diff_pct: number | null;
}

export interface TimeseriesResponse {
  asOf: DataAsOf;
  metric: string;
  label: string;
  granularity: "day" | "week" | "month";
  from: string;
  to: string;
  points: TimeseriesPoint[];
  clamped?: boolean;
  note?: string;
}

export interface BreakdownRow {
  key: string;
  label: string;
  /** = views (BE Phase 1.5 chỉ còn nguồn views). */
  value: number;
  views: number;
  places: number;
  share_pct: number;
  /** Chỉ by=region có (số tỉnh có số liệu của miền, B1). */
  provinces?: number;
  split_key?: string;
  split_label?: string;
}

export interface BreakdownOther {
  key: "other";
  label: string;
  value: number;
  views: number;
  places: number;
  grouped: number;
  share_pct: number;
  provinces?: number;
}

export interface BreakdownResponse {
  asOf: DataAsOf;
  metric: string;
  label: string;
  by: string;
  split_by: string | null;
  from: string;
  to: string;
  rows: BreakdownRow[];
  other: BreakdownOther | null;
  total: number;
  clamped?: boolean;
  note?: string;
}

export type HexCell =
  | {
      province: string;
      label: string;
      views: number;
      places: number;
      share_pct: number;
    }
  | { h3: string; province: string; connections: number; venues: number };

export interface HexesResponse {
  asOf: DataAsOf;
  res: "province" | 7 | 8;
  date: string;
  cells: HexCell[];
  other: { views: number; places: number; grouped: number } | null;
  note?: string;
}

/** B2 — ma trận địa điểm theo loại × miền (mục 13 bảng chuẩn). */
export interface CategoryMienRow {
  business_category: string | null;
  mien: string | null;
  places: number;
}

export interface CategoryMienResponse {
  asOf: DataAsOf;
  date: string;
  rows: CategoryMienRow[];
  /** B2 không scope được theo tỉnh (bảng nguồn không có chiều tỉnh) —
      BE trả note khi lọc province. */
  note?: string;
}

/** B3 — top đối tác hạ tầng (mục 12 bảng chuẩn). */
export interface TopPartner {
  rank: number;
  workspace_id: number;
  workspace_name: string;
  workspace_class: string | null;
  business_category: string | null;
  views: number;
  places: number;
}

export interface TopPartnersResponse {
  asOf: DataAsOf;
  window_days: number;
  as_of: string;
  partners: TopPartner[];
  /** B3 thu hẹp theo region/province (BE cộng views/places theo tỉnh,
      xếp hạng lại top 10); không lọc = toàn quốc. BE trả note khi lọc. */
  note?: string;
}

/** B4 — leaderboard tỉnh theo tổng views cửa sổ (mục 7 bảng chuẩn:
    rank tính lại từ tổng views cửa sổ, không lấy rank ngày lẻ). */
export interface TopProvince {
  rank: number;
  province_code: string;
  province_name: string;
  region_name: string | null;
  mien: string | null;
  views: number;
  places: number;
  partners: number;
  top_categories: string | null;
}

export interface TopProvincesResponse {
  asOf: DataAsOf;
  from: string;
  to: string;
  provinces: TopProvince[];
  clamped?: boolean;
  note?: string;
}

export interface MetaMetric {
  key: string;
  label: string;
  min_tier: string;
}

export interface MetaDimensionItem {
  code: string;
  label: string;
  count?: number;
  region?: string;
  venues?: number;
}

export interface MetaResponse {
  asOf: DataAsOf;
  metrics: MetaMetric[];
  dimensions: {
    venue_types: MetaDimensionItem[];
    provinces: MetaDimensionItem[];
    regions: MetaDimensionItem[];
    industries: MetaDimensionItem[];
    formats: MetaDimensionItem[];
  };
  thresholds: { min_venues: number; min_connections: number };
  matrix_note: string;
}

export interface EtlStatusResponse {
  runs: Array<{ status: string; [key: string]: unknown }>;
}

/** Culture Points (Wikidata, CC0) — 5 loại hình theo contract BE chốt
    2026-12-09: GET /v1/culture-points?region=&province=&culture_type=.
    Mở cho guest. Dữ liệu cộng đồng, KHÔNG phải nguồn chính thức. */
export const CULTURE_TYPES = [
  "heritage",
  "museum",
  "craft_village",
  "festival",
  "community",
] as const;

export type CultureType = (typeof CULTURE_TYPES)[number];

export function isCultureType(value: string): value is CultureType {
  return (CULTURE_TYPES as readonly string[]).includes(value);
}

export interface CulturePoint {
  qid: string;
  name: string;
  type: CultureType;
  province_code: string;
  lat: number;
  lng: number;
  admin_unit: string;
  source_url: string;
}

export interface CulturePointsResponse {
  asOf: DataAsOf;
  total: number;
  points: CulturePoint[];
  attribution: string;
}

/** Lead token (JWT `{type:"lead", lead_id, exp}`) còn hạn, hoặc null. */
export function getLeadToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = window.localStorage.getItem(LEAD_TOKEN_STORAGE_KEY);
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return token; // không decode được → để server quyết
  try {
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
    ) as { exp?: number };
    if (typeof payload.exp === "number" && payload.exp * 1000 < nowMs()) {
      window.localStorage.removeItem(LEAD_TOKEN_STORAGE_KEY);
      return null;
    }
  } catch {
    return token; // payload lạ → để server quyết, không tự chặn
  }
  return token;
}

/**
 * Tầng hiện tại: account nếu session hợp lệ, lead nếu có lead token
 * còn hạn, còn lại guest. Lead token chỉ gửi kèm khi KHÔNG có session
 * (account cao hơn lead — route handler cũng ưu tiên cookie session).
 */
export async function getDataTier(): Promise<{
  tier: DataTier;
  leadToken: string | null;
}> {
  const session = await getSession().catch(() => null);
  if (session) return { tier: "account", leadToken: null };
  const leadToken = getLeadToken();
  return { tier: leadToken ? "lead" : "guest", leadToken };
}

async function fetchData<T>(path: string): Promise<T> {
  const leadToken = getLeadToken();
  const headers: Record<string, string> = {};
  if (leadToken) headers.Authorization = `Bearer ${leadToken}`;
  const res = await fetch(`/api/data${path}`, {
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new ApiError(
      body?.error?.message ?? `Data API ${res.status}`,
      res.status,
      body?.error?.code ?? "data_error",
    );
  }
  return res.json() as Promise<T>;
}

function qs(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

/** Snapshot KPI (views/places/partners/provinces). region/province thu
    hẹp views/places/provinces_covered/partners theo tỉnh trong phạm vi
    (partners = distinct workspace từ dữ liệu top đối tác theo tỉnh,
    chỉ có cho cửa sổ 30/90/365; partners_prev khi lọc trả null — BE). */
export function fetchSnapshot(
  days?: number,
  opts?: { region?: string; province?: string },
): Promise<SnapshotResponse> {
  return fetchData<SnapshotResponse>(
    `/v1/snapshot${qs({ days, region: opts?.region, province: opts?.province })}`,
  );
}

export function fetchTimeseries(params: {
  metric: string;
  from: string;
  to: string;
  region?: string;
  province?: string;
  venue_type?: string;
  granularity?: "day" | "week" | "month";
}): Promise<TimeseriesResponse> {
  return fetchData<TimeseriesResponse>(`/v1/timeseries${qs(params)}`);
}

export function fetchBreakdown(params: {
  metric: string;
  by: string;
  split_by?: string;
  from: string;
  to: string;
  region?: string;
  province?: string;
  venue_type?: string;
}): Promise<BreakdownResponse> {
  return fetchData<BreakdownResponse>(`/v1/breakdown${qs(params)}`);
}

export function fetchHexes(params: {
  /** res 7/8 = ô H3; BỎ TRỐNG = theo tỉnh (BE: res int|None, "province"
      không phải giá trị hợp lệ — res=province trả 422). */
  res?: 7 | 8;
  bbox?: string;
  province?: string;
  region?: string;
  date?: string;
}): Promise<HexesResponse> {
  return fetchData<HexesResponse>(`/v1/hexes${qs(params)}`);
}

export function fetchMeta(locale: string = "vi"): Promise<MetaResponse> {
  return fetchData<MetaResponse>(`/v1/meta${qs({ locale })}`);
}

/** B1 — breakdown theo miền (mục 8 bảng chuẩn). metric=views mở cho
    mọi tầng từ 2026-12-07. */
export function fetchRegionBreakdown(params: {
  from: string;
  to: string;
  region?: string;
  province?: string;
}): Promise<BreakdownResponse> {
  return fetchBreakdown({ metric: "views", by: "region", ...params });
}

/** B2 — ma trận địa điểm theo loại × miền, 1 ngày (mặc định ngày mới
    nhất). Views mở cho mọi tầng từ 2026-12-07. region thu hẹp cột
    miền; province được nhận nhưng bảng nguồn không có chiều tỉnh nên
    không thu hẹp — BE trả note. */
export function fetchPlacesByCategoryMien(
  date?: string,
  opts?: { region?: string; province?: string },
): Promise<CategoryMienResponse> {
  return fetchData<CategoryMienResponse>(
    `/v1/places/by-category-mien${qs({ date, region: opts?.region, province: opts?.province })}`,
  );
}

/** B3 — top đối tác hạ tầng (views mở cho mọi tầng từ 2026-12-07).
    window_days chỉ 30/90/365
    (đúng 3 cửa sổ đã sync); mặc định 30. region/province thu hẹp theo
    tỉnh trong phạm vi (BE cộng views/places theo tỉnh, xếp hạng lại
    top 10); không lọc = toàn quốc. BE trả note khi lọc. */
export function fetchTopPartners(
  window_days?: number,
  opts?: { region?: string; province?: string },
): Promise<TopPartnersResponse> {
  return fetchData<TopPartnersResponse>(
    `/v1/partners/top${qs({ window_days, region: opts?.region, province: opts?.province })}`,
  );
}

/** B4 — leaderboard tỉnh theo tổng views cửa sổ (views mở cho mọi
    tầng từ 2026-12-07).
    limit=34 lấy đủ 34 tỉnh cho bong bóng bản đồ (mục 6: hexes gộp
    ngưỡng nên có thể thiếu tỉnh nhỏ, B4 không gộp). region: chỉ tỉnh
    trong miền đó; province: chỉ tỉnh đó. */
export function fetchTopProvinces(params: {
  from?: string;
  to?: string;
  limit?: number;
  region?: string;
  province?: string;
}): Promise<TopProvincesResponse> {
  return fetchData<TopProvincesResponse>(`/v1/provinces/top${qs(params)}`);
}

export function fetchEtlStatus(): Promise<EtlStatusResponse> {
  return fetchData<EtlStatusResponse>("/v1/etl/status");
}

/** Culture Points (Wikidata, CC0) — chỉ hiển thị bản ghi API trả về,
    không bịa tọa độ. region/province tái dùng filter hiện tại;
    culture_type là 1 trong 5 slug CULTURE_TYPES (bỏ trống = tất cả). */
export function fetchCulturePoints(params: {
  region?: string;
  province?: string;
  culture_type?: string;
}): Promise<CulturePointsResponse> {
  return fetchData<CulturePointsResponse>(
    `/v1/culture-points${qs(params)}`,
  );
}

/** Server có thể clamp cửa sổ thời gian (trả `clamped: true` + note). */
export function isClamped(response: { clamped?: boolean }): boolean {
  return response.clamped === true;
}

/** 403 từ Data API = mục bị khóa với tầng hiện tại (server enforce). */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}
