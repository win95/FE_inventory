// Tầng gọi API duy nhất của Frontend — mọi dữ liệu hiển thị đều đi qua đây.
//
// Kiến trúc BFF: trình duyệt chỉ nói chuyện với Next.js; Next.js gọi các
// dịch vụ phía sau (FastAPI, Strapi).
//   - Trình duyệt: gọi same-origin /api/backend/* → route handler Next.js
//     proxy sang FastAPI (xem src/app/api/backend/[...path]/route.ts).
//     Không còn địa chỉ backend nào trong bundle trình duyệt.
//   - Server (SSR/server component): gọi thẳng BACKEND_URL (xem lib/backend).
//   - Nội dung: Strapi CMS — chỉ gọi phía server, xem src/lib/strapi.ts
//     (blog, case study, product, nội dung home).
// Không mock, không số liệu ghi cứng: backend chưa chạy hoặc kho rỗng thì
// trả về trạng thái rỗng/lỗi rõ ràng.
//
// Realtime (quyết định của tran ~12:55 +07, 18/11): backend loop-push toàn bộ
// dữ liệu, chấp nhận trễ tới 1 phút. Frontend nhận snapshot đầy đủ qua SSE;
// mất SSE thì polling lại mỗi 60 giây — không gọi dày hơn, không tự suy ra
// số liệu từ delta.
import type {
  ContactPayload,
  CoverageResponse,
  LeadProfilePayload,
  LeadSubmitPayload,
  LeadSubmitResponse,
  NetworkStats,
  NewsletterPayload,
  OtpVerifyResponse,
  SuggestResponse,
} from "./types";
import { translate, type Locale } from "./i18n";
import { ApiError } from "./errors";
import { BACKEND_URL } from "./backend";

export { ApiError } from "./errors";
export { fetchCaseStudies, isStrapiConfigured, STRAPI_BASE_URL } from "./strapi";

// Base URL gọi backend theo ngữ cảnh chạy: trình duyệt đi qua proxy
// same-origin /api/backend (route handler Next.js), server gọi thẳng
// BACKEND_URL. Path "/api/..." giữ nguyên ở cả hai ngữ cảnh — proxy chỉ bỏ
// tiền tố /api/backend rồi chuyển tiếp.
function apiBase(): string {
  if (typeof window === "undefined") return BACKEND_URL;
  return "/api/backend";
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  locale: Locale = "vi",
): Promise<T> {
  const base = apiBase();
  if (typeof window === "undefined" && !base) {
    throw new ApiError(translate(locale, "api.noBackendConfig"), 0);
  }
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError(translate(locale, "api.backendUnreachable"), 0);
  }
  if (!res.ok) {
    // Backend trả lỗi thống nhất {"error": {"code", "message"}} (+ details
    // tùy endpoint, vd. OTP_WRONG kèm { attemptsLeft }) — giữ lại code để
    // giao diện xử lý theo từng loại lỗi thay vì chỉ hiện chữ chung.
    let code: string | undefined;
    let details: unknown;
    try {
      const body = (await res.clone().json()) as {
        error?: { code?: string; message?: string; details?: unknown };
      };
      code = body.error?.code;
      details = body.error?.details;
    } catch {
      // Body không phải JSON thì dùng thông báo chung bên dưới.
    }
    throw new ApiError(
      translate(locale, "api.backendError", { status: String(res.status) }),
      res.status,
      code,
      details,
    );
  }
  return (await res.json()) as T;
}

function isEmptyList<T>(value: T[] | null | undefined): boolean {
  return !value || value.length === 0;
}

export async function fetchNetworkStats(): Promise<NetworkStats | null> {
  return requestJson<NetworkStats | null>("/api/network-stats");
}

// Locale đi kèm mọi request dữ liệu: tên tỉnh/thành backend trả theo
// locale đó (mặc định vi) để nút EN/VN đổi cả dữ liệu, không chỉ chữ cứng.
export async function fetchCoverage(locale: Locale = "vi"): Promise<CoverageResponse | null> {
  return requestJson<CoverageResponse | null>(`/api/coverage?locale=${locale}`, undefined, locale);
}

export async function fetchSuggest(
  prompt: string,
  locale: Locale = "vi",
  options: { logPrompt?: boolean } = {},
): Promise<SuggestResponse> {
  return requestJson<SuggestResponse>(
    "/api/suggest",
    {
      method: "POST",
      // Refresh số liệu realtime thì logPrompt: false để khỏi ghi trùng prompt
      // vào prompt_logs của backend (xem SuggestRequest.logPrompt).
      body: JSON.stringify({ prompt, locale, logPrompt: options.logPrompt ?? true }),
    },
    locale,
  );
}

// Lead form R1-2 (LEAD-01, BE 11-14): gửi lead → backend tạo OTP gửi qua
// email (hiện giả lập — ghi log; email thật khi chốt nhà cung cấp, BE 13).
// Trả về leadId để màn OTP xác thực tiếp; đừng dùng submitLead cũ nữa.
export async function submitLeadV2(
  payload: LeadSubmitPayload,
  locale: Locale = "vi",
): Promise<LeadSubmitResponse> {
  return requestJson<LeadSubmitResponse>(
    "/api/leads",
    { method: "POST", body: JSON.stringify(payload) },
    locale,
  );
}

export async function verifyLeadOtp(
  leadId: number,
  code: string,
  locale: Locale = "vi",
): Promise<OtpVerifyResponse> {
  return requestJson<OtpVerifyResponse>(
    `/api/leads/${leadId}/verify`,
    { method: "POST", body: JSON.stringify({ code }) },
    locale,
  );
}

export async function resendLeadOtp(
  leadId: number,
  locale: Locale = "vi",
): Promise<{ sent: boolean }> {
  return requestJson<{ sent: boolean }>(
    `/api/leads/${leadId}/resend`,
    { method: "POST", body: "{}" },
    locale,
  );
}

// Bổ sung hồ sơ sau khi đã xác thực (FE 21): cần leadToken (cấp ở bước
// verify) gửi kèm Authorization — backend kiểm tra token khớp leadId.
export async function completeLeadProfile(
  leadId: number,
  leadToken: string,
  payload: LeadProfilePayload,
  locale: Locale = "vi",
): Promise<void> {
  await requestJson(
    `/api/leads/${leadId}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${leadToken}` },
      body: JSON.stringify(payload),
    },
    locale,
  );
}

// Đăng ký nhận tin ở footer (FE 18). BE 17 (double opt-in) ở R1-4 — hiện
// chỉ lưu email + gửi xác nhận giả lập (ghi log), trả 202.
export async function subscribeNewsletter(
  payload: NewsletterPayload,
  locale: Locale = "vi",
): Promise<void> {
  await requestJson(
    "/api/newsletter",
    { method: "POST", body: JSON.stringify(payload) },
    locale,
  );
}

// Đăng ký sự kiện (FE 36, BE 15): 201 { registrationId, registered,
// duplicate } — đăng ký trùng email trong 24h trả duplicate=true, không lỗi.
export async function registerEvent(
  slug: string,
  payload: { name: string; email: string; phone?: string; consent: boolean; locale: string },
  locale: Locale = "vi",
): Promise<{ registrationId: number; registered: boolean; duplicate: boolean }> {
  return requestJson<{ registrationId: number; registered: boolean; duplicate: boolean }>(
    `/api/events/${encodeURIComponent(slug)}/register`,
    { method: "POST", body: JSON.stringify(payload) },
    locale,
  );
}

// Nộp CV (FE 43, BE 16): multipart (file PDF/DOCX ≤ 5 MB) — không dùng
// requestJson vì nó ép Content-Type JSON; lỗi BE trả theo format chung
// {"error": {"code", "message"}} nên parse thủ công ở đây.
export async function applyJob(
  slug: string,
  formData: FormData,
  locale: Locale = "vi",
): Promise<{ applicationId: number; received: boolean }> {
  const base = apiBase();
  if (typeof window === "undefined" && !base) {
    throw new ApiError(translate(locale, "api.noBackendConfig"), 0);
  }
  let res: Response;
  try {
    res = await fetch(`${base}/api/jobs/${encodeURIComponent(slug)}/apply`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new ApiError(translate(locale, "api.backendUnreachable"), 0);
  }
  if (!res.ok) {
    let code: string | undefined;
    let message: string | undefined;
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code;
      message = body.error?.message;
    } catch {
      // Body không phải JSON — giữ message mặc định theo status.
    }
    throw new ApiError(message ?? translate(locale, "api.backendUnreachable"), res.status, code);
  }
  return (await res.json()) as { applicationId: number; received: boolean };
}

// Xác nhận newsletter (FE 41, BE 17): token dùng 1 lần, hết hạn sau 7 ngày.
export async function confirmNewsletter(
  token: string,
  locale: Locale = "vi",
): Promise<{ subscribed: boolean; confirmed: boolean }> {
  return requestJson<{ subscribed: boolean; confirmed: boolean }>(
    `/api/newsletter/confirm?token=${encodeURIComponent(token)}`,
    { method: "GET" },
    locale,
  );
}

// Tìm kiếm nội dung (FE 45-47, BE 18-20): GET /api/search của FastAPI —
// đọc Strapi live (cache 5 phút), khớp không dấu, trả facet đếm theo loại.
// BE trả url không tiền tố locale (/products/...) — trang gọi tự gắn locale.
export interface SearchResultItem {
  type: string;
  slug: string;
  title: string;
  summary: string;
  url: string;
  locale: string;
  market: string;
  date: string | null;
}

export interface SearchResponse {
  results: SearchResultItem[];
  facets: Record<string, number>;
  total: number;
  page: number;
  pageSize: number;
  source: string;
}

export async function searchContent(
  q: string,
  opts: { locale?: string; type?: string; page?: number; pageSize?: number } = {},
  locale: Locale = "vi",
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q });
  if (opts.locale) params.set("locale", opts.locale);
  if (opts.type) params.set("type", opts.type);
  if (opts.page) params.set("page", String(opts.page));
  if (opts.pageSize) params.set("pageSize", String(opts.pageSize));
  return requestJson<SearchResponse>(`/api/search?${params.toString()}`, { method: "GET" }, locale);
}

export async function submitContact(payload: ContactPayload, locale: Locale = "vi"): Promise<void> {
  await requestJson(
    "/api/contact",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    locale,
  );
}

export function isEmptySuggest(data: SuggestResponse): boolean {
  return (
    isEmptyList(data.locations) &&
    isEmptyList(data.formats) &&
    data.overview.locations === 0 &&
    data.overview.venues === 0
  );
}

// Chu kỳ realtime đã chốt: backend loop-push full snapshot, trễ tới 1 phút
// được chấp nhận — Frontend polling dự phòng cũng đúng 60 giây, không nhanh hơn.
export const REALTIME_POLL_MS = 60_000;

// Đăng ký nhận snapshot NetworkStats đầy đủ qua SSE; mất kết nối thì tự
// chuyển sang polling 60 giây. Trả về hàm hủy đăng ký.
export function subscribeNetworkStats(
  onSnapshot: (stats: NetworkStats | null) => void,
  onError: (message: string) => void,
  locale: Locale = "vi",
): () => void {
  // Chỉ gọi từ trình duyệt: SSE đi qua proxy same-origin /api/backend
  // (route handler Next.js stream tiếp từ backend).
  let stopped = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let source: EventSource | null = null;

  const pollOnce = async () => {
    try {
      onSnapshot(await fetchNetworkStats());
    } catch (err) {
      onError(err instanceof Error ? err.message : translate(locale, "api.statsFailed"));
    }
  };
  const startPolling = () => {
    if (pollTimer !== null || stopped) return;
    void pollOnce();
    pollTimer = setInterval(() => void pollOnce(), REALTIME_POLL_MS);
  };
  const stopPolling = () => {
    if (pollTimer !== null) clearInterval(pollTimer);
    pollTimer = null;
  };

  try {
    source = new EventSource(`${apiBase()}/api/events/stats`);
    source.onmessage = (event) => {
      try {
        onSnapshot(JSON.parse(event.data) as NetworkStats | null);
      } catch {
        onError(translate(locale, "api.realtimeUnreadable"));
      }
    };
    source.onerror = () => {
      source?.close();
      source = null;
      if (!stopped) startPolling();
    };
  } catch {
    startPolling();
  }

  return () => {
    stopped = true;
    stopPolling();
    source?.close();
    source = null;
  };
}

// ---- Tài khoản website (FE 67-68, R2-3) — khớp docs/r2-3-auth.md (BE) ----

// GET /v1/meta (không cần auth): danh sách chiều + nhãn từ bảng BE — form
// lead đọc provinces từ đây thay vì hardcode 34 tỉnh (xem LeadForm).
export async function fetchMetaProvinces(
  locale: Locale = "vi",
): Promise<{ code: string; label: string }[]> {
  const meta = await requestJson(
    `/v1/meta?locale=${locale}`,
    { method: "GET" },
    locale,
  );
  const provinces = (meta as { dimensions?: { provinces?: { code: string; label: string }[] } })
    .dimensions?.provinces;
  if (!Array.isArray(provinces)) return [];
  return provinces
    .filter((p) => typeof p.code === "string" && typeof p.label === "string")
    .map((p) => ({ code: p.code, label: p.label }));
}

// POST /v1/accounts — tạo tài khoản từ lead đã xác thực OTP (cần leadToken
// cấp ở bước verify). BE lũy đẳng: lead đã convert (pipeline) thì trả tài
// khoản đã có kèm password mới; email khác đã có tài khoản → 409.
export async function createAccount(
  leadToken: string,
  payload: { password: string; email?: string },
  locale: Locale = "vi",
): Promise<{ user: unknown; token: string; linked: boolean }> {
  return requestJson(
    "/v1/accounts",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${leadToken}` },
      body: JSON.stringify(payload),
    },
    locale,
  );
}

// GET /v1/auth/activate?token= — kiểm tra link kích hoạt trong email.
export async function checkActivationToken(
  token: string,
  locale: Locale = "vi",
): Promise<{ email: string }> {
  return requestJson(
    `/v1/auth/activate?token=${encodeURIComponent(token)}`,
    { method: "GET" },
    locale,
  );
}

// POST /v1/auth/activate — kích hoạt + đặt mật khẩu mới (≥ 8 ký tự).
export async function activateAccount(
  token: string,
  newPassword: string,
  locale: Locale = "vi",
): Promise<{ activated: boolean; email: string }> {
  return requestJson(
    "/v1/auth/activate",
    { method: "POST", body: JSON.stringify({ token, new_password: newPassword }) },
    locale,
  );
}

// POST /v1/auth/resend-activation — gửi lại email kích hoạt (200 generic
// cả khi email không tồn tại / đã kích hoạt — không lộ user có hay không).
export async function resendActivation(email: string, locale: Locale = "vi"): Promise<void> {
  await requestJson(
    "/v1/auth/resend-activation",
    { method: "POST", body: JSON.stringify({ email }) },
    locale,
  );
}

// POST /v1/auth/forgot-password — quên mật khẩu (200 generic như trên).
export async function forgotPassword(email: string, locale: Locale = "vi"): Promise<void> {
  await requestJson(
    "/v1/auth/forgot-password",
    { method: "POST", body: JSON.stringify({ email }) },
    locale,
  );
}

// GET /v1/me — chỉ gọi phía server (server component đọc cookie phiên rồi
// truyền token vào đây); trình duyệt không giữ JWT nên không gọi hàm này.
export async function fetchMe(
  token: string,
  locale: Locale = "vi",
): Promise<import("./types").MeProfile> {
  return requestJson(
    "/v1/me",
    { method: "GET", headers: { Authorization: `Bearer ${token}` } },
    locale,
  );
}
