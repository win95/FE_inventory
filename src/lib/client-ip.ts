// IP client gửi sang BE trong `x-forwarded-for` (BFF /api/data + /api/backend). KHÔNG chuyển nguyên XFF trình duyệt gửi: BE tin XFF khi peer là mạng nội bộ (container FE) và lấy mục ĐẦU — client tự đặt XFF là đổi được IP, vượt rate limit 60/p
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
