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
  connections: number;
  views: number;
  venues: number;
  partners: number;
  provinces_covered: number;
  growth_pct: number | null;
  per_day: number;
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
  value: number;
  connections: number;
  venues: number;
  share_pct: number;
  split_key?: string;
  split_label?: string;
}

export interface BreakdownOther {
  key: "other";
  label: string;
  value: number;
  connections: number;
  venues: number;
  grouped: number;
  share_pct: number;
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
      connections: number;
      venues: number;
      share_pct: number;
    }
  | { h3: string; province: string; connections: number; venues: number };

export interface HexesResponse {
  asOf: DataAsOf;
  res: "province" | 7 | 8;
  date: string;
  cells: HexCell[];
  other: { connections: number; venues: number; grouped: number } | null;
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

export function fetchSnapshot(days?: number): Promise<SnapshotResponse> {
  return fetchData<SnapshotResponse>(`/v1/snapshot${qs({ days })}`);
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

export function fetchEtlStatus(): Promise<EtlStatusResponse> {
  return fetchData<EtlStatusResponse>("/v1/etl/status");
}

/** Server có thể clamp cửa sổ thời gian (trả `clamped: true` + note). */
export function isClamped(response: { clamped?: boolean }): boolean {
  return response.clamped === true;
}

/** 403 từ Data API = mục bị khóa với tầng hiện tại (server enforce). */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}
