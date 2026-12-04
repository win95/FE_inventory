// IP client gửi sang BE trong `x-forwarded-for` (BFF /api/data + /api/backend).
//
// KHÔNG chuyển nguyên XFF trình duyệt gửi: BE tin XFF khi peer là mạng
// nội bộ (container FE) và lấy mục ĐẦU — client tự đặt XFF là đổi được
// IP, vượt rate limit 60/phút của khách. BFF chỉ gửi đúng MỘT IP: mục do
// proxy tin cậy gần nhất ghi vào (đếm từ phải sang, TRUSTED_PROXY_HOPS
// proxy đứng trước Next.js — mặc định 1 = ingress-nginx). Mọi mục bên trái
// (client tự khai) bị bỏ. TRUSTED_PROXY_HOPS=0 = không proxy nào: không
// gửi XFF (BE thấy IP container FE).
// Không có XFF thì Next.js tự điền IP socket (base-server: `??=`).
const hops = (() => {
  const n = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10);
  return Number.isFinite(n) && n >= 0 ? n : 1;
})();

export function forwardedClientIp(request: Request): string | null {
  if (hops === 0) return null;
  const xff = request.headers.get("x-forwarded-for");
  if (!xff) return null;
  const chain = xff
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (chain.length === 0) return null;
  const ip = chain[Math.max(0, chain.length - hops)];
  // Chỉ nhận chuỗi giống IPv4/IPv6 — không chuyển rác sang BE.
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : null;
}
