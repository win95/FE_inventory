// Khóa localStorage giữ lead token (JWT `{type:"lead", lead_id, exp}`,
// TTL 60 phút) — nguồn duy nhất của hằng này (R2-2: src/lib/data-api.ts
// cũng đọc từ đây để gắn Authorization cho Data API). SignUpForm re-export
// để LeadForm (import từ "./SignUpForm") không phải sửa.
export const LEAD_TOKEN_STORAGE_KEY = "awing_lead_token";
