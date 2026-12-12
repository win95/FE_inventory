// Tọa độ gần đúng của 34 tỉnh/thành (lat/lng) — để fly-to, khớp polygon tỉnh đang chọn và đặt bong bóng ở trang tỉnh phía trình duyệt. Nguồn: cùng file BE dùng để sinh dữ liệu tỉnh (`scripts/data/province_centroids.csv` trong repo BE_inventory). Đây là dữ liệu địa lý tĩnh

export interface ProvinceCentroid {
  lat: number;
  lng: number;
}

/** Khóa: mã tỉnh như BE trả (`province` trong /v1/meta). */
export const PROVINCE_CENTROIDS: Record<string, ProvinceCentroid> = {
  "An Giang": { lat: 10.5216, lng: 105.1259 },
  "Bac Ninh": { lat: 21.1214, lng: 106.1118 },
  "Ca Mau": { lat: 9.1525, lng: 105.1964 },
  "Cao Bang": { lat: 22.6667, lng: 106.25 },
  "Can Tho": { lat: 10.0452, lng: 105.7469 },
  "Da Nang": { lat: 16.0544, lng: 108.2022 },
  "Dak Lak": { lat: 12.6667, lng: 108.0375 },
  "Dien Bien": { lat: 21.3867, lng: 103.023 },
  "Dong Nai": { lat: 10.9536, lng: 106.8243 },
  "Dong Thap": { lat: 10.47, lng: 105.63 },
  "Gia Lai": { lat: 13.9833, lng: 108.0 },
  "Ha Noi": { lat: 21.0285, lng: 105.8542 },
  "Ha Tinh": { lat: 18.3421, lng: 105.9059 },
  "Hai Phong": { lat: 20.8449, lng: 106.6881 },
  "Ho Chi Minh": { lat: 10.8231, lng: 106.6297 },
  "Hue": { lat: 16.4637, lng: 107.5909 },
  "Hung Yen": { lat: 20.6467, lng: 106.0511 },
  "Khanh Hoa": { lat: 12.2585, lng: 109.0527 },
  "Lai Chau": { lat: 22.3862, lng: 103.4703 },
  "Lam Dong": { lat: 11.9417, lng: 108.4583 },
  "Lang Son": { lat: 21.853, lng: 106.761 },
  "Lao Cai": { lat: 22.4809, lng: 103.975 },
  "Nghe An": { lat: 18.6796, lng: 105.6813 },
  "Ninh Binh": { lat: 20.2539, lng: 105.975 },
  "Phu Tho": { lat: 21.3078, lng: 105.4018 },
  "Quang Ngai": { lat: 15.1214, lng: 108.7929 },
  "Quang Ninh": { lat: 21.0064, lng: 107.2925 },
  "Quang Tri": { lat: 16.8167, lng: 107.1858 },
  "Son La": { lat: 21.3247, lng: 103.9182 },
  "Tay Ninh": { lat: 11.3352, lng: 106.1093 },
  "Thai Nguyen": { lat: 21.5677, lng: 105.8252 },
  "Thanh Hoa": { lat: 19.8067, lng: 105.7764 },
  "Tuyen Quang": { lat: 21.8239, lng: 105.218 },
  "Vinh Long": { lat: 10.2396, lng: 105.9574 },
};

export function provinceCentroid(code: string): ProvinceCentroid | null {
  return PROVINCE_CENTROIDS[code] ?? null;
}

/** Chuẩn hóa tên tỉnh để so khớp: bỏ dấu, thường hóa, bỏ tiền tố hành chính (Thành phố/Tỉnh/TP). */
export function normalizeProvinceKey(name: string): string {
  const folded = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  for (const prefix of ["thanhpho", "tinh", "tp"]) {
    if (folded.startsWith(prefix)) return folded.slice(prefix.length);
  }
  return folded;
}

/** Tra tọa độ theo TÊN tỉnh (đầy đủ hay rút gọn đều khớp: "Thành phố Hồ Chí Minh", "TP. Hồ Chí Minh", "Ho Chi Minh"). */
export function provinceCentroidByName(name: string): ProvinceCentroid | null {
  const want = normalizeProvinceKey(name);
  for (const [key, value] of Object.entries(PROVINCE_CENTROIDS)) {
    if (normalizeProvinceKey(key) === want) return value;
  }
  // Hậu tố: "Thừa Thiên Huế" vẫn khớp "Hue".
  for (const [key, value] of Object.entries(PROVINCE_CENTROIDS)) {
    const k = normalizeProvinceKey(key);
    if (k.length >= 3 && want.endsWith(k)) return value;
  }
  return null;
}

/** Slug URL cho trang tỉnh: "Ha Noi" → "ha-noi", "Ho Chi Minh" → "ho-chi-minh". */
export function provinceSlug(code: string): string {
  return code
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Khớp slug URL với mã tỉnh — chấp nhận cả mã gốc ("Ha Noi"). */
export function matchProvinceSlug(slug: string, code: string): boolean {
  return provinceSlug(slug) === provinceSlug(code);
}
