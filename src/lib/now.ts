// "Bây giờ" cho server component — tính TRONG "use cache".
//
// Next 16 + cacheComponents cấm Date.now()/new Date() trực tiếp trong khi
// prerender (blocking-prerender-current-time → log lỗi mỗi request ở
// /events, /careers...). Giá trị tính trong "use cache" thì hợp lệ: được
// chốt theo vòng đời cache rồi làm mới nền. Độ lệch tối đa ≈ revalidate
// (15 phút) — đủ cho việc chia upcoming/past và ẩn job hết hạn theo ngày;
// KHÔNG dùng cho việc cần chính xác từng giây (vd. hạn token → data-api.ts
// vẫn dùng nowMs() ở request-time).
//
// Lưu ý: expire phải ≥ 5 phút, nếu không Next coi là "dynamic" và đẩy
// cả trang ra khỏi shell prerender.
import { cacheLife } from "next/cache";
import { todayIso } from "./format";

export async function getNowMs(): Promise<number> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  return Date.now();
}

/** Ngày hôm nay theo giờ VN (YYYY-MM-DD). */
export async function getTodayIso(): Promise<string> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  return todayIso();
}
