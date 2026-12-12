// Orchestrator trang /data Radar thống nhất (P1–P4).
//
// - Tier: getDataTier() lúc mount (account/lead/guest) — giống trang cũ.
// - Dữ liệu: fetch qua src/lib/data-api.ts + BFF /api/data (no-store),
//   KHÔNG fetch nội dung khóa (venue_type chỉ khi tier cho).
//   Views MỞ cho guest từ 2026-12-07 (tran đảo khóa 2026-12-04 chỉ
//   với metric views): B4/B3 + trend/B1 fetch cho mọi tầng.
// - Store Zustand chỉ giữ UI state (view/layers/selection/sidebar) —
//   KHÔNG cache dữ liệu API trong store (xem §8.1 mục 4).
// - Khi tier đổi trong phiên: XÓA dữ liệu theo tier cũ + selection trước
//   khi fetch lại (không để số liệu account ló ra cho guest sau logout).
// - Dark theme: class "dark" gắn lên documentElement lúc mount (shadcn
//   portal render ở body, ngoài div .dark cục bộ) — gỡ khi unmount.
// - Map pan/zoom KHÔNG gây fetch (chỉ filter/view/tier/res đổi mới fetch
//   — tránh vượt 60/min /v1, xem §8.1 mục 3).

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import RadarTopBar from "./RadarTopBar";
import RadarSidebar from "./RadarSidebar";
import RadarPanels from "./RadarPanels";
import RadarDetailPanel from "./RadarDetailPanel";
import RadarExplorer from "./RadarExplorer";
import KpiStrip from "./KpiStrip";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import {
  filterQuery,
  filterSearchParams,
  parseFilterValues,
  type DataFilterValues,
} from "./DataFilters";
import type { ProvinceDatum } from "./RadarMap";
import { normalizeProvinceKey, provinceCentroidByName } from "@/lib/data/province-centroids";
import {
  parseDashboardView,
  useDataDashboard,
  type DashboardView,
  type MapSelection,
} from "@/lib/data-dashboard-store";
import {
  fetchBreakdown,
  fetchCulturePoints,
  fetchMeta,
  fetchRegionBreakdown,
  fetchSnapshot,
  fetchTimeseries,
  fetchTopPartners,
  fetchTopProvinces,
  fetchTransportPoints,
  getDataTier,
  isForbidden,
  type BreakdownResponse,
  type CulturePoint,
  type CulturePointsResponse,
  type DataTier,
  type MetaResponse,
  type SnapshotResponse,
  type TimeseriesResponse,
  type TopPartnersResponse,
  type TopProvincesResponse,
  type TransportPoint,
  type TransportPointsResponse,
} from "@/lib/data-api";
import { AUTH_CHANGE_EVENT } from "@/lib/auth";
import { useLocale } from "../LocaleProvider";

const RadarMap = dynamic(() => import("./RadarMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-neutral-950 text-sm text-neutral-500">
      Loading map…
    </div>
  ),
});

// URL một param duy nhất: province=<mã> là nguồn sự thật cho lọc +
// panel + bôi sáng + fly-to; culture=<QID>/transport=<source_id> mở
// panel điểm và không đụng province. selected=province-<mã>|culture-<QID> chỉ còn được
// ĐỌC để chuẩn hoá link cũ đã chia sẻ, app không ghi selected nữa.
type LegacySelectedParam =
  | { kind: "province"; id: string }
  | { kind: "culture"; id: string };
function parseLegacySelectedParam(
  raw: string | null,
): LegacySelectedParam | null {
  if (!raw) return null;
  const dash = raw.indexOf("-");
  if (dash <= 0) return null;
  const kind = raw.slice(0, dash);
  const id = raw.slice(dash + 1);
  if (!id || (kind !== "province" && kind !== "culture")) return null;
  return { kind, id };
}

/** Chuẩn hoá mã/tên miền về Bac/Trung/Nam; giá trị khác (vd "Đông Nam Bộ") -> null = chưa rõ. */
function regionKey(value: string | null | undefined): string | null {
  const key = normalizeProvinceKey(value ?? "");
  if (key === "bac" || key === "mienbac") return "Bac";
  if (key === "trung" || key === "mientrung") return "Trung";
  if (key === "nam" || key === "miennam") return "Nam";
  return null;
}

export default function DataDashboard() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tier, setTier] = useState<DataTier>("guest");
  const [tierResolved, setTierResolved] = useState(false);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [metaResolved, setMetaResolved] = useState(false);
  const [snapshot, setSnapshot] = useState<SnapshotResponse | null>(null);
  const [trend, setTrend] = useState<TimeseriesResponse | null>(null);
  // B4 — leaderboard tỉnh (mục 7): nguồn DUY NHẤT cho Top tỉnh + tô
  // tỉnh trên bản đồ (mục 6, limit=34 lấy đủ 34 tỉnh — breakdown by=province
  // gộp ngưỡng nên thiếu tỉnh nhỏ, B4 không gộp). Views mở cho guest
  // từ 2026-12-07 (đảo khóa 2026-12-04).
  const [topProvinces, setTopProvinces] =
    useState<TopProvincesResponse | null>(null);
  const [venueTypes, setVenueTypes] = useState<BreakdownResponse | null>(null);
  // B1 — breakdown theo miền (mục 8, views mở cho mọi tầng).
  const [regionBd, setRegionBd] = useState<BreakdownResponse | null>(null);
  // B3 — top đối tác hạ tầng (mục 12, views mở cho mọi tầng).
  const [topPartners, setTopPartners] =
    useState<TopPartnersResponse | null>(null);
  // Culture Points (Wikidata, CC0) — mở cho mọi tầng, chỉ bản ghi API
  // trả về (có tọa độ); không bịa dữ liệu/tọa độ.
  const [culturePoints, setCulturePoints] =
    useState<CulturePointsResponse | null>(null);
  // Transport Points (OSM, ODbL) — mở cho mọi tầng, chỉ bản ghi API trả về.
  const [transportPoints, setTransportPoints] =
    useState<TransportPointsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cultureError, setCultureError] = useState<string | null>(null);
  const [transportError, setTransportError] = useState<string | null>(null);
  const [venueTypeError, setVenueTypeError] = useState<string | null>(null);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [origin] = useState(() =>
    typeof window !== "undefined" ? window.location.origin : "",
  );
  const [flyTo, setFlyTo] = useState<string | null>(null);
  // Deep link đã thử restore cho giá trị param nào (chống mở lại panel vừa đóng).
  const restoredFor = useRef<string | null>(null);
  // Restore/handler xóa selection cũ trong lúc chờ dữ liệu tỉnh mới:
  // không để selection effect hiểu nhầm là đóng panel rồi xóa province=.
  const suppressSelectionClearUrlRef = useRef(false);

  const selection = useDataDashboard((s) => s.selection);
  const select = useDataDashboard((s) => s.select);
  const clearSelection = useDataDashboard((s) => s.clearSelection);
  const layers = useDataDashboard((s) => s.layers);
  const setLayer = useDataDashboard((s) => s.setLayer);
  const sidebarOpen = useDataDashboard((s) => s.sidebarOpen);
  const setSidebarOpen = useDataDashboard((s) => s.setSidebarOpen);

  const chartRef = useRef<HTMLDivElement | null>(null);

  // §8.1 mục 4 — điều chỉnh state TRONG RENDER khi tier đổi (pattern
  // React docs "storing information from previous renders"): xóa dữ
  // liệu tier cũ trước khi commit, không để số liệu account ló ra cho
  // guest sau logout. (Không làm trong effect: lint react-hooks
  // set-state-in-effect cấm setState đồng bộ trong effect.)
  // Selection tỉnh không cần xóa ở đây: selection tỉnh mở cho mọi
  // tầng nên không rò số liệu theo tier.
  const [prevTier, setPrevTier] = useState<DataTier>(tier);
  if (prevTier !== tier) {
    setPrevTier(tier);
    setSnapshot(null);
    setTrend(null);
    setTopProvinces(null);
    setVenueTypes(null);
    setRegionBd(null);
    setTopPartners(null);
    setCulturePoints(null);
    setTransportPoints(null);
    setError(null);
    setCultureError(null);
    setTransportError(null);
    setVenueTypeError(null);
    setRegionError(null);
    setLoading(true);
  }

  // ?view=methodology cũ (đã bỏ) rớt về overview nhờ parseDashboardView.
  const view = parseDashboardView(searchParams.get("view"));
  const regionParam = searchParams.get("region") ?? "";
  // Link cũ selected=province-<mã> thắng province lệch ngay ở tầng
  // filters hiệu dụng, nên KPI/Explorer/dropdown không render phạm
  // vi tỉnh khác panel trong lúc chờ effect gộp về province=<mã>.
  // Văn hóa giữ nguyên bộ lọc tỉnh đi kèm.
  const filters: DataFilterValues = useMemo(() => {
    const parsed = parseFilterValues(searchParams, tier);
    const selected = parseLegacySelectedParam(searchParams.get("selected"));
    const scopeProvince =
      selected?.kind === "province" ? selected.id : parsed.province;
    if (!scopeProvince) return parsed;
    const metaItem = (meta?.dimensions.provinces ?? []).find(
      (p) =>
        p.code === scopeProvince ||
        normalizeProvinceKey(p.label) === normalizeProvinceKey(scopeProvince),
    );
    let province = parsed.province;
    if (selected?.kind === "province") {
      if (metaItem) province = metaItem.code;
      else if (!meta)
        province = /^\d+$/.test(selected.id) ? selected.id : parsed.province;
      else if (provinceCentroidByName(selected.id)) province = selected.id;
      else province = ""; // Selected sai: không fetch theo province lệch/rác.
    }
    const itemRegion = regionKey(metaItem?.region);
    const region =
      parsed.region && itemRegion && itemRegion !== regionKey(parsed.region)
        ? ""
        : parsed.region;
    return { ...parsed, province, region };
  }, [searchParams, tier, meta]);

  const { from, to } = useMemo(() => filterQuery(filters), [filters]);

  // Dark theme toàn trang /data (kể cả portal shadcn ở body).
  useEffect(() => {
    document.documentElement.classList.add("dark");
    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, []);

  // Tier + meta lúc mount.
  useEffect(() => {
    let cancelled = false;
    const detectTier = async () => {
      const { tier: detected } = await getDataTier();
      if (!cancelled) {
        setTier(detected);
        setTierResolved(true);
      }
    };
    detectTier();
    // §8.1 mục 4 — đăng nhập/đăng xuất GIỮA PHIÊN (không remount):
    // DataDashboard trước đây chỉ đọc tier lúc mount, nên logout rồi ở
    // lại trang /data thì tier vẫn "account" và panel H3 vẫn hiện số
    // liệu account cho guest (leak thật, verify live 2026-12-02).
    // Đăng ký sự kiện auth-change (logoutAccount/login đều dispatch)
    // để đọc lại tier ngay; render-guard (prevTier !== tier) xóa dữ
    // liệu tier cũ và shownSelection ẩn selection H3.
    window.addEventListener(AUTH_CHANGE_EVENT, detectTier);
    (async () => {
      try {
        const m = await fetchMeta(locale);
        if (!cancelled) setMeta(m);
      } catch {
        // Meta lỗi → trang vẫn chạy với filter rỗng.
      } finally {
        if (!cancelled) setMetaResolved(true);
      }
    })();
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGE_EVENT, detectTier);
    };
  }, [locale]);

  // Dữ liệu chính: snapshot cho mọi tầng; B4 (tỉnh) + B3
  // (đối tác) + timeseries + B1 (miền) theo metric=views fetch cho MỌI
  // tầng (views mở cho guest từ 2026-12-07). Chỉ venue_type (lead+)
  // vẫn gating theo tier. Chạy lại khi tier/locale/filters đổi. Việc
  // xóa dữ liệu tier cũ đã làm ở render-guard trên, effect này chỉ fetch.
  // Metric connections KHÔNG còn nguồn từ ACM (BE trả rỗng + note) nên
  // mọi fetch ở đây dùng metric=views.
  useEffect(() => {
    if (!tierResolved) return;
    let cancelled = false;
    (async () => {
      try {
        const granularity =
          filters.days <= 30 ? "day" : filters.days <= 90 ? "week" : "month";
        // B3 chỉ có 3 cửa sổ đã sync (30/90/365) — map days của filter về cửa sổ gần nhất.
        const partnerWindow =
          filters.days <= 30 ? 30 : filters.days <= 90 ? 90 : 365;
        // Snapshot/B3/B4 theo filter region/province (2026-12-08): snapshot + B4 thu hẹp thật theo tỉnh; B3 thu hẹp theo region/province như snapshot/B4 (BE cộng vie
        const snap = await fetchSnapshot(filters.days, {
          region: filters.region,
          province: filters.province,
        });
        if (cancelled) return;
        setError(null);
        setVenueTypeError(null);
        setRegionError(null);
        setSnapshot(snap);
        const [topProv, partners] = await Promise.all([
          fetchTopProvinces({
            from,
            to,
            limit: 34,
            region: filters.region,
            province: filters.province,
          }),
          fetchTopPartners(partnerWindow, {
            region: filters.region,
            province: filters.province,
          }),
        ]);
        if (cancelled) return;
        setTopProvinces(topProv);
        setTopPartners(partners);
        try {
          const [ts, regions] = await Promise.all([
            fetchTimeseries({
              metric: "views",
              from,
              to,
              region: filters.region || undefined,
              province: filters.province || undefined,
              venue_type: filters.venue_type || undefined,
              granularity,
            }),
            fetchRegionBreakdown({
              from,
              to,
              region: filters.region || undefined,
              province: filters.province || undefined,
            }),
          ]);
          if (cancelled) return;
          setTrend(ts);
          setRegionBd(regions);
          setRegionError(null);
        } catch (viewsErr) {
          if (!cancelled) {
            setTrend(null);
            setRegionBd(null);
            setRegionError(
              isForbidden(viewsErr)
                ? t("data.lockedViews")
                : viewsErr instanceof Error
                  ? viewsErr.message
                  : t("data.loadFailed"),
            );
          }
        }
        if (tier !== "guest") {
          try {
            const vt = await fetchBreakdown({
              metric: "views",
              by: "venue_type",
              from,
              to,
              region: filters.region || undefined,
              province: filters.province || undefined,
              venue_type: filters.venue_type || undefined,
            });
            if (!cancelled) {
              setVenueTypes(vt);
              setVenueTypeError(null);
            }
          } catch (vtErr) {
            if (!cancelled) {
              setVenueTypes(null);
              setVenueTypeError(
                isForbidden(vtErr)
                  ? t("data.lockedVenueType")
                  : vtErr instanceof Error
                    ? vtErr.message
                    : t("data.venueTypeLoadFailed"),
              );
            }
          }
        } else {
          // Guest: venue_type vẫn khóa (lead+) — không fetch, panel
          // hiện LockedCard.
          setVenueTypes(null);
          setVenueTypeError(null);
        }
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : t("data.loadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // §8.1 mục 3: KHÔNG đưa `view` vào deps — dữ liệu fetch không phụ
    // thuộc view, chuyển view không được fetch lại 3-4 request vô ích
    // (tránh dồn request về /v1, giới hạn 60/phút).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tierResolved,
    tier,
    locale,
    filters.days,
    filters.region,
    filters.venue_type,
    filters.province,
    from,
    to,
  ]);

  // Culture Points: chỉ khi layer bật (không fetch
  // khi layer tắt). Không phụ thuộc days/view: endpoint không có cửa sổ
  // thời gian; region/province/culture_type thu hẹp theo filter. Mở cho
  // guest nên không gating theo tier. Không xóa points cũ trong effect:
  // dữ liệu chỉ hiện qua shownCulturePoints (rỗng khi layer tắt).
  const needCulture = layers.culture;
  const shownCulturePoints: CulturePoint[] = useMemo(
    () => (needCulture ? (culturePoints?.points ?? []) : []),
    [needCulture, culturePoints],
  );
  useEffect(() => {
    if (!tierResolved || !needCulture) return;
    let cancelled = false;
    (async () => {
      try {
        const cp = await fetchCulturePoints({
          region: filters.region || undefined,
          province: filters.province || undefined,
          culture_type: filters.culture_type || undefined,
        });
        if (!cancelled) {
          setCulturePoints(cp);
          setCultureError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setCulturePoints(null);
          setCultureError(
            err instanceof Error ? err.message : t("data.cultureLoadFailed"),
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // t đổi identity mỗi render — không đưa vào deps (tránh refetch vô hạn).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierResolved, needCulture, filters.region, filters.province, filters.culture_type]);

  // Transport Points: chỉ khi layer bật (mặc định tắt), lọc theo
  // region/province/transport_type như culture. Lỗi riêng, không phá dashboard.
  const needTransport = layers.transport;
  const shownTransportPoints: TransportPoint[] = useMemo(
    () => (needTransport ? (transportPoints?.points ?? []) : []),
    [needTransport, transportPoints],
  );
  useEffect(() => {
    if (!tierResolved || !needTransport) return;
    let cancelled = false;
    (async () => {
      try {
        const tp = await fetchTransportPoints({
          type: filters.transport_type || undefined,
          region: filters.region || undefined,
          province: filters.province || undefined,
        });
        if (!cancelled) {
          setTransportPoints(tp);
          setTransportError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setTransportPoints(null);
          setTransportError(
            err instanceof Error ? err.message : t("data.transportLoadFailed"),
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // t đổi identity mỗi render — không đưa vào deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tierResolved, needTransport, filters.region, filters.province, filters.transport_type]);

  // Deep link transport=<source_id>: tự bật layer (mặc định tắt) để fetch + restore panel.
  // Chỉ chạy khi param đổi — user tắt layer lúc panel đang mở không bị bật lại.
  const transportParamForLayer = searchParams.get("transport");
  useEffect(() => {
    if (
      transportParamForLayer &&
      !useDataDashboard.getState().layers.transport
    ) {
      setLayer("transport", true);
    }
  }, [transportParamForLayer, setLayer]);

  // Số liệu tô tỉnh (mục 6) từ B4 limit=34: đủ 34 tỉnh, không gộp
  // ngưỡng như breakdown (tỉnh views<1000 hoặc places<5 sẽ rơi
  // vào `other` ở nguồn kia và biến khỏi bản đồ).
  const totalTopViews = useMemo(
    () => (topProvinces?.provinces ?? []).reduce((s, p) => s + p.views, 0),
    [topProvinces],
  );
  const provinceData: ProvinceDatum[] = useMemo(() => {
    if (!topProvinces) return [];
    return topProvinces.provinces
      .map((p) => {
        // B4 trả mã số ("100079") nhưng tọa độ khóa theo TÊN tỉnh — tra theo tên.
        const c = provinceCentroidByName(p.province_name);
        if (!c) return null;
        return {
          code: p.province_code,
          label: p.province_name,
          views: p.views,
          places: p.places,
          sharePct:
            totalTopViews > 0
              ? (p.views * 100) / totalTopViews
              : null,
          lng: c.lng,
          lat: c.lat,
        } as ProvinceDatum;
      })
      .filter((p): p is ProvinceDatum => p !== null);
  }, [topProvinces, totalTopViews]);

  // Tỉnh có thuộc miền không: true/false khi biết chắc từ B4/meta,
  // null khi dữ liệu miền chưa rõ (region_name ACM không phải mã miền).
  const provinceInRegion = useCallback(
    (code: string, region: string): boolean | null => {
      if (!region) return true;
      const want = regionKey(region);
      if (!want) return null;
      const row = topProvinces?.provinces.find((p) => p.province_code === code);
      const rowRegion = regionKey(row?.mien) ?? regionKey(row?.region_name);
      if (rowRegion) return rowRegion === want;
      const item = (meta?.dimensions.provinces ?? []).find((p) => p.code === code);
      const itemRegion = regionKey(item?.region);
      if (itemRegion) return itemRegion === want;
      if (regionParam === region && provinceData.some((x) => x.code === code))
        return true;
      return null;
    },
    [topProvinces, meta, provinceData, regionParam],
  );

  // Giữ params mới nhất đã phát hành: patch liên tiếp (vd search ghi
  // province rồi effect ghi param khác) không ghi đè nhau khi router chưa commit.
  const latestParamsRef = useRef<URLSearchParams | null>(null);
  const lastIssuedParamsRef = useRef<string | null>(null);
  useEffect(() => {
    const current = searchParams.toString();
    if (current !== lastIssuedParamsRef.current) {
      latestParamsRef.current = new URLSearchParams(current);
    }
  }, [searchParams]);

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(
        latestParamsRef.current?.toString() ?? searchParams.toString(),
      );
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      // Điểm ghi URL duy nhất của dashboard: link cũ selected= luôn bị
      // gộp về province=/culture= tại đây, app không ghi selected nữa.
      // Patch province/culture tường minh thắng link cũ; không có patch
      // tương ứng thì selected cũ thắng province lệch.
      const legacyRaw = next.get("selected");
      if (legacyRaw) {
        const legacy = parseLegacySelectedParam(legacyRaw);
        next.delete("selected");
        if (legacy?.kind === "province" && !("province" in patch)) {
          next.set("province", legacy.id);
          next.delete("culture");
          next.delete("transport");
        } else if (legacy?.kind === "culture" && !("culture" in patch)) {
          next.set("culture", legacy.id);
        } else if (!legacy && !("province" in patch)) {
          next.delete("province");
        }
      }
      const nextStr = next.toString();
      // Replace trùng URL đã phát hành chỉ gây vòng effect/render thừa.
      if (nextStr === latestParamsRef.current?.toString()) return;
      latestParamsRef.current = new URLSearchParams(nextStr);
      lastIssuedParamsRef.current = nextStr;
      router.replace(`${pathname}?${nextStr}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const onViewChange = useCallback(
    (v: DashboardView) => setParams({ view: v === "overview" ? null : v }),
    [setParams],
  );

  // Tra tỉnh theo mã số (province-100079) hay tên (province-Dak Lak): B4 trả mã số nhưng link cũ/bấm bản đồ ghi tên.
  const resolveProvince = useCallback(
    (id: string): ProvinceDatum | null => {
      const byCode = provinceData.find((x) => x.code === id);
      if (byCode) return byCode;
      const want = normalizeProvinceKey(id);
      const byName = provinceData.find(
        (x) => normalizeProvinceKey(x.label) === want,
      );
      if (byName) return byName;
      const row = topProvinces?.provinces.find(
        (p) =>
          p.province_code === id ||
          normalizeProvinceKey(p.province_name) === want,
      );
      if (row) {
        const c = provinceCentroidByName(row.province_name);
        if (!c) return null;
        return {
          code: row.province_code,
          label: row.province_name,
          views: row.views,
          places: row.places,
          sharePct:
            totalTopViews > 0 ? (row.views * 100) / totalTopViews : null,
          lng: c.lng,
          lat: c.lat,
        };
      }
      // Tỉnh hợp lệ nhưng bị filter hiện tại loại khỏi B4 (vd deep link
      // tỉnh ngoài miền đang lọc): meta có đủ mã + nhãn tỉnh — dựng
      // panel 0 theo mã chuẩn, số thật về sau khi refetch theo tỉnh.
      const metaItem = (meta?.dimensions.provinces ?? []).find(
        (p) => p.code === id || normalizeProvinceKey(p.label) === want,
      );
      if (metaItem) {
        const c = provinceCentroidByName(metaItem.label);
        return {
          code: metaItem.code,
          label: metaItem.label,
          views: 0,
          places: 0,
          sharePct: 0,
          lng: c?.lng ?? 0,
          lat: c?.lat ?? 0,
        };
      }
      // Tỉnh không có hàng B4 nhưng khớp tên (vd bấm vùng chưa có số liệu): mở panel 0.
      const c = provinceCentroidByName(id);
      if (!c) return null;
      return {
        code: id,
        label: id,
        views: 0,
        places: 0,
        sharePct: 0,
        lng: c.lng,
        lat: c.lat,
      };
    },
    [provinceData, topProvinces, totalTopViews, meta],
  );

  // Phương án B (tran chốt 2026-12-12): chọn tỉnh = lọc luôn toàn bộ
  // dữ liệu — province=<mã> là param duy nhất cho bộ lọc + panel +
  // bôi sáng + fly-to, Overview lẫn Explorer cùng thu hẹp. Phạm vi tỉnh
  // thắng miền: đang lọc miền mà tỉnh ngoài miền (hoặc chưa rõ thuộc
  // miền) thì dọn param region, tránh BE giao hai phạm vi thành rỗng;
  // tỉnh thuộc miền thì giữ region.
  const onSelectProvince = useCallback(
    (province: ProvinceDatum) => {
      const canonical = resolveProvince(province.code) ?? province;
      const code = canonical.code;
      select({
        kind: "province",
        code,
        label: canonical.label,
        views: canonical.views,
        places: canonical.places,
        sharePct: canonical.sharePct,
      });
      setFlyTo(code);
      restoredFor.current = `province:${code}`;
      const dropRegion =
        Boolean(regionParam) && provinceInRegion(code, regionParam) !== true;
      setParams({
        province: code,
        selected: null,
        culture: null,
        transport: null,
        ...(dropRegion ? { region: null } : {}),
      });
    },
    [resolveProvince, select, regionParam, provinceInRegion, setParams],
  );

  // Bấm hàng xếp hạng / Explorer / tìm kiếm: tra tỉnh theo mã rồi chọn
  // + lọc (giống hệt bấm polygon tỉnh). Chưa tra được (meta/B4 chưa
  // tải): ghi province=<mã>, restore effect mở panel khi dữ liệu về.
  const onSelectProvinceByCode = useCallback(
    (code: string) => {
      const b = resolveProvince(code);
      if (b) {
        onSelectProvince(b);
        return;
      }
      if (!(selection?.kind === "province" && selection.code === code)) {
        if (selection) suppressSelectionClearUrlRef.current = true;
        clearSelection();
      }
      restoredFor.current = null;
      setFlyTo(code);
      setParams({
        province: code,
        selected: null,
        culture: null,
        transport: null,
        ...(regionParam && provinceInRegion(code, regionParam) !== true
          ? { region: null }
          : {}),
      });
    },
    [
      resolveProvince,
      onSelectProvince,
      selection,
      clearSelection,
      regionParam,
      provinceInRegion,
      setParams,
    ],
  );

  const onFilterChange = useCallback(
    (patch: Partial<DataFilterValues>) => {
      // Chỉ đụng tới key có trong patch — key không có giữ nguyên trên URL
      // (đổi số ngày không được xóa region/venue_type/province và ngược lại).
      const next: Record<string, string | null> = {};
      if ("days" in patch) next.days = patch.days != null ? String(patch.days) : null;
      if ("venue_type" in patch) next.venue_type = patch.venue_type ?? null;
      if ("culture_type" in patch)
        next.culture_type = patch.culture_type ?? null;
      if ("transport_type" in patch)
        next.transport_type = patch.transport_type ?? null;
      if ("province" in patch) {
        // Dropdown tỉnh ghi cùng param province= với panel/highlight:
        // chọn tỉnh = lọc + panel; xóa tỉnh = xóa province + panel tỉnh.
        const code = patch.province ?? "";
        if (code) {
          if ("region" in patch) {
            // Patch đồng thời tỉnh + miền: tỉnh thắng nếu miền loại trừ
            // tỉnh (hoặc chưa rõ thuộc miền), không ghi URL mâu thuẫn.
            const finalRegion = patch.region ?? "";
            next.region =
              finalRegion && provinceInRegion(code, finalRegion) !== true
                ? null
                : finalRegion || null;
          }
          const b = resolveProvince(code);
          if (b) onSelectProvince(b);
          else onSelectProvinceByCode(code);
          if (Object.keys(next).length) setParams(next);
          return;
        }
        next.province = null;
        next.selected = null;
        if ("region" in patch) next.region = patch.region ?? null;
        const legacy = parseLegacySelectedParam(searchParams.get("selected"));
        if (legacy?.kind === "culture" && !searchParams.get("culture")) {
          next.culture = legacy.id;
        }
        if (selection?.kind === "province") clearSelection();
        setParams(next);
        return;
      }
      if ("region" in patch) {
        next.region = patch.region ?? null;
        // Đổi miền loại trừ tỉnh đang chọn (hoặc chưa rõ thuộc miền)
        // thì xóa province=, giữ miền mới. Tỉnh thuộc miền mới thì giữ
        // province=; xóa miền cũng giữ tỉnh. Panel văn hóa không bị
        // xóa theo: chỉ bỏ bộ lọc tỉnh mâu thuẫn.
        const currentCode =
          selection?.kind === "province" ? selection.code : filters.province;
        if (
          patch.region &&
          patch.region !== regionParam &&
          currentCode &&
          provinceInRegion(currentCode, patch.region) !== true
        ) {
          next.province = null;
          next.selected = null;
          const legacy = parseLegacySelectedParam(searchParams.get("selected"));
          if (legacy?.kind === "culture" && !searchParams.get("culture")) {
            next.culture = legacy.id;
          }
          if (selection?.kind === "province") clearSelection();
        }
      }
      setParams(next);
    },
    [
      resolveProvince,
      onSelectProvince,
      onSelectProvinceByCode,
      setParams,
      searchParams,
      selection,
      clearSelection,
      regionParam,
      filters.province,
      provinceInRegion,
    ],
  );

  // Bấm marker điểm văn hóa → culture=<QID>, không đụng province=
  // (giữ bộ lọc tỉnh nếu đang có, chỉ mở panel văn hóa).
  const onSelectCulture = useCallback(
    (p: CulturePoint) => {
      select({ kind: "culture", point: p });
      setParams({ culture: p.qid, selected: null, transport: null });
    },
    [select, setParams],
  );

  // Bấm marker giao thông -> transport=<source_id>, không đụng province=
  // (giữ bộ lọc tỉnh nếu đang có, chỉ mở panel giao thông, đóng panel văn hóa).
  const onSelectTransport = useCallback(
    (p: TransportPoint) => {
      select({ kind: "transport", point: p });
      setParams({ transport: p.source_id, selected: null, culture: null });
    },
    [select, setParams],
  );

  // Nhãn tỉnh cho panel điểm văn hóa (meta) — fallback là mã tỉnh.
  const provinceLabel = useCallback(
    (code: string) =>
      meta?.dimensions.provinces.find((p) => p.code === code)?.label ?? code,
    [meta],
  );

  // Selection chỉ còn tỉnh + điểm văn hóa — cả hai mở cho mọi tầng
  // nên không gating theo tier (store Zustand là module-level, tồn
  // tại qua logout/navigation nhưng không còn số liệu khóa nào trong
  // selection để rò).
  const shownSelection: MapSelection = selection;

  // Selection ĐỔI thì URL đổi theo một param duy nhất: tỉnh ->
  // province=<mã> (xóa culture), văn hóa -> culture=<QID> (giữ
  // province). Đóng panel tỉnh xóa province; đóng panel văn hóa chỉ
  // xóa culture, province còn đó thì panel tỉnh mở lại. URL đổi từ
  // bên ngoài không bị effect này ghi đè — restore effect xử lý.
  const prevSelectionRef = useRef<MapSelection>(selection);
  useEffect(() => {
    const prev = prevSelectionRef.current;
    if (shownSelection === prev) return;
    prevSelectionRef.current = shownSelection;
    if (shownSelection) suppressSelectionClearUrlRef.current = false;
    if (!shownSelection) {
      setFlyTo(null);
      if (suppressSelectionClearUrlRef.current) {
        suppressSelectionClearUrlRef.current = false;
        return;
      }
      if (prev?.kind === "province") {
        setParams({ province: null, selected: null });
      } else if (prev?.kind === "culture") {
        setParams({ culture: null, selected: null });
      } else if (prev?.kind === "transport") {
        // Đóng panel giao thông chỉ xóa transport; province còn đó thì
        // restore effect mở lại panel tỉnh.
        setParams({ transport: null, selected: null });
      }
      return;
    }
    if (shownSelection.kind === "province") {
      if (
        searchParams.get("province") !== shownSelection.code ||
        searchParams.get("selected") !== null ||
        searchParams.get("culture") !== null ||
        searchParams.get("transport") !== null
      ) {
        setParams({
          province: shownSelection.code,
          selected: null,
          culture: null,
          transport: null,
        });
      }
      return;
    }
    if (shownSelection.kind === "transport") {
      if (
        searchParams.get("transport") !== shownSelection.point.source_id ||
        searchParams.get("selected") !== null ||
        searchParams.get("culture") !== null
      ) {
        setParams({
          transport: shownSelection.point.source_id,
          selected: null,
          culture: null,
        });
      }
      return;
    }
    if (
      searchParams.get("culture") !== shownSelection.point.qid ||
      searchParams.get("selected") !== null ||
      searchParams.get("transport") !== null
    ) {
      setParams({
        culture: shownSelection.point.qid,
        selected: null,
        transport: null,
      });
    }
  }, [shownSelection, searchParams, setParams]);

  // Restore từ URL một param duy nhất + chuẩn hoá link cũ:
  // province=<mã> mở panel/bôi sáng/fly-to; culture=<QID> mở panel
  // văn hóa (giữ province); selected= cũ được gộp về hai param này
  // bằng router.replace, selected tỉnh thắng province lệch, selected
  // sai thì dọn selected + province. Không còn province/culture thì
  // selection store cũng bị xóa — URL là nguồn sự thật.
  useEffect(() => {
    // SearchParams cũ chưa commit sau khi handler đã phát hành URL mới:
    // không restore từ URL cũ (sẽ ghi đè thao tác chọn tỉnh vừa bấm).
    if (
      latestParamsRef.current &&
      searchParams.toString() !== latestParamsRef.current.toString()
    ) {
      return;
    }
    const rawSelected = searchParams.get("selected");
    const provinceParam = searchParams.get("province");
    const cultureParam = searchParams.get("culture");
    const legacy = parseLegacySelectedParam(rawSelected);
    const clearForRestore = () => {
      if (!selection) return;
      suppressSelectionClearUrlRef.current = true;
      clearSelection();
    };

    const cleanLegacyProvince = () => {
      restoredFor.current = rawSelected;
      if (selection?.kind === "province") clearForRestore();
      if (selection?.kind === "culture" && !cultureParam) clearForRestore();
      setParams({ selected: null, province: null });
    };

    if (rawSelected && !legacy) {
      cleanLegacyProvince();
      return;
    }

    if (legacy?.kind === "province") {
      const b = resolveProvince(legacy.id);
      if (!b && meta) {
        cleanLegacyProvince();
        return;
      }
      if (b && selection?.kind === "province" && selection.code === b.code) {
        restoredFor.current = `province:${b.code}`;
        setParams({
          province: b.code,
          selected: null,
          culture: null,
          transport: null,
          ...(regionParam && provinceInRegion(b.code, regionParam) !== true
            ? { region: null }
            : {}),
        });
        return;
      }
      if (!topProvinces) {
        if (selection) clearForRestore();
        return; // Tỉnh hợp lệ: chờ B4 để panel có số thật.
      }
      if (!b) {
        if (!metaResolved) return;
        cleanLegacyProvince();
        return;
      }
      restoredFor.current = `province:${b.code}`;
      onSelectProvince(b);
      return;
    }

    // transport=<source_id> thắng culture= nếu cả hai cùng có (panel loại trừ);
    // param sai chỉ dọn sau khi fetch xong (transportPoints non-null), giữ province.
    const transportParam = searchParams.get("transport");
    if (transportParam) {
      if (
        provinceParam &&
        regionParam &&
        provinceInRegion(provinceParam, regionParam) === false
      ) {
        setParams({ region: null });
      }
      const point = (transportPoints?.points ?? []).find(
        (x) => x.source_id === transportParam,
      );
      if (!point) {
        if (transportPoints) {
          if (selection?.kind === "transport") clearForRestore();
          setParams({ transport: null, selected: null });
        } else if (selection?.kind !== "transport") {
          clearForRestore();
        }
        return;
      }
      restoredFor.current = `transport:${point.source_id}`;
      if (
        !(
          selection?.kind === "transport" &&
          selection.point.source_id === point.source_id
        )
      ) {
        onSelectTransport(point);
      } else if (cultureParam || rawSelected) {
        setParams({ culture: null, selected: null });
      }
      return;
    }

    const cultureId = legacy?.kind === "culture" ? legacy.id : cultureParam;
    if (cultureId) {
      if (legacy?.kind === "culture" && cultureParam !== cultureId) {
        setParams({ culture: cultureId, selected: null });
      }
      if (
        provinceParam &&
        regionParam &&
        provinceInRegion(provinceParam, regionParam) === false
      ) {
        setParams({ region: null });
      }
      const point = (culturePoints?.points ?? []).find(
        (x) => x.qid === cultureId,
      );
      if (!point) {
        if (culturePoints) {
          if (selection?.kind === "culture") clearForRestore();
          setParams({ culture: null, selected: null });
        } else if (selection?.kind !== "culture") {
          clearForRestore();
        }
        return;
      }
      restoredFor.current = `culture:${point.qid}`;
      if (!(selection?.kind === "culture" && selection.point.qid === point.qid)) {
        onSelectCulture(point);
      }
      return;
    }

    if (provinceParam) {
      const b = resolveProvince(provinceParam);
      if (b) {
        restoredFor.current = `province:${b.code}`;
        if (selection?.kind === "province" && selection.code === b.code) {
          const dropRegion =
            Boolean(regionParam) &&
            provinceInRegion(b.code, regionParam) !== true;
          if (provinceParam !== b.code || dropRegion) {
            setParams({
              province: b.code,
              selected: null,
              ...(dropRegion ? { region: null } : {}),
            });
          }
        } else if (topProvinces) {
          onSelectProvince(b);
        } else if (selection) {
          clearForRestore();
        }
        return;
      }
      if (meta || (topProvinces && metaResolved)) {
        if (selection?.kind === "province") clearForRestore();
        setParams({ province: null, selected: null });
      }
      return;
    }

    if (selection) {
      setFlyTo(null);
      clearForRestore();
    }
  }, [
    searchParams,
    regionParam,
    topProvinces,
    meta,
    metaResolved,
    resolveProvince,
    provinceInRegion,
    culturePoints,
    transportPoints,
    selection,
    clearSelection,
    onSelectProvince,
    onSelectCulture,
    onSelectTransport,
    setParams,
  ]);

  // Tìm kiếm tỉnh: chọn + lọc toàn bộ như click polygon (phương án B).
  const onSearchProvince = useCallback(
    (code: string) => onSelectProvinceByCode(code),
    [onSelectProvinceByCode],
  );

  const onFilterProvince = useCallback(
    (code: string) => {
      onSelectProvinceByCode(code);
      if (view !== "overview") onViewChange("overview");
    },
    [onSelectProvinceByCode, onViewChange, view],
  );

  const onToggleSidebar = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileSidebarOpen(true);
    } else {
      setSidebarOpen(!sidebarOpen);
    }
  }, [sidebarOpen, setSidebarOpen]);

  const shareUrl = origin
    ? `${origin}${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`
    : "";
  const embedQs = filterSearchParams(filters);
  const embedUrl = origin
    ? `${origin}/${locale}/network/embed${embedQs ? `?${embedQs}` : ""}`
    : "";

  const mapLabels = {
    views:
      snapshot?.labels.views ??
      meta?.metrics.find((m) => m.key === "views")?.label ??
      t("data.metric"),
    places:
      snapshot?.labels.places ??
      meta?.metrics.find((m) => m.key === "places")?.label ??
      t("data.metric"),
  };

  return (
    // pt-16: né header site (fixed, cao 65px) — không có offset này thì
    // top bar (tab view) nằm dưới header và không bấm được.
    <div className="dark radar-dots bg-[#0f0f0f] pt-16 text-neutral-200">
      <RadarTopBar
        view={view}
        onViewChange={onViewChange}
        tier={tier}
        meta={meta}
        filters={filters}
        onFilterChange={onFilterChange}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((v) => !v)}
        onSearchProvince={onSearchProvince}
        shareUrl={shareUrl}
        embedUrl={embedUrl}
        trend={trend}
        provinces={topProvinces}
        chartRef={chartRef}
        onToggleSidebar={onToggleSidebar}
      />

      <div className="flex">
        <RadarSidebar
          view={view}
          onViewChange={onViewChange}
          asOf={snapshot?.asOf.date ?? null}
          cultureType={filters.culture_type}
          onCultureTypeChange={(v) => onFilterChange({ culture_type: v })}
          transportType={filters.transport_type}
          onTransportTypeChange={(v) =>
            onFilterChange({ transport_type: v })
          }
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="min-w-0 flex-1">
          {error ? (
            <div className="m-3 rounded-xl border border-red-900 bg-red-950/50 p-4 text-sm text-red-300">
              {error}
            </div>
          ) : null}

          <>
              {cultureError ? (
                <div
                  role="status"
                  className="mx-3 mt-2 flex items-start justify-between gap-3 rounded-lg border border-amber-900/60 bg-amber-950/40 px-3 py-2 text-sm text-amber-200"
                >
                  <span>{cultureError}</span>
                  <button
                    type="button"
                    className="shrink-0 text-xs font-medium text-amber-300 underline underline-offset-2 hover:text-amber-100"
                    onClick={() => setCultureError(null)}
                  >
                    {t("data.dismissError")}
                  </button>
                </div>
              ) : null}
              {transportError ? (
                <div
                  role="status"
                  className="mx-3 mt-2 flex items-start justify-between gap-3 rounded-lg border border-amber-900/60 bg-amber-950/40 px-3 py-2 text-sm text-amber-200"
                >
                  <span>{transportError}</span>
                  <button
                    type="button"
                    className="shrink-0 text-xs font-medium text-amber-300 underline underline-offset-2 hover:text-amber-100"
                    onClick={() => setTransportError(null)}
                  >
                    {t("data.dismissError")}
                  </button>
                </div>
              ) : null}
              <div className="relative h-[420px] min-h-[360px] md:h-[44vh] md:min-h-[360px]">
                <RadarMap
                  provinces={provinceData}
                  showProvinceBubbles={false}
                  culturePoints={shownCulturePoints}
                  showCulture={layers.culture}
                  transportPoints={shownTransportPoints}
                  showTransport={layers.transport}
                  flyToProvince={flyTo}
                  selection={shownSelection}
                  onSelectProvince={onSelectProvince}
                  onSelectCulture={onSelectCulture}
                  onSelectTransport={onSelectTransport}
                  labels={mapLabels}
                />
                <RadarDetailPanel
                  selection={shownSelection}
                  from={from}
                  to={to}
                  onFilterProvince={onFilterProvince}
                  provinceLabel={provinceLabel}
                />
              </div>

              {/* Dải KPI kiểu Radar: hàng số lớn ngay dưới bản đồ, không
                  nổi che bản đồ nữa (bản đồ ngắn lại nên KPI + mục
                  Explore cùng lọt 1 màn hình 1440x900). */}
              <div className="bg-[#0f0f0f] px-3 py-3">
                <KpiStrip meta={meta} snapshot={snapshot} />
                {snapshot?.note ? (
                  <p className="mt-2 text-xs text-neutral-500">
                    {snapshot.note}
                  </p>
                ) : null}
              </div>

              {/* Tiêu đề mục Explore (view explorer đã có h1 riêng). */}
              {view !== "explorer" && !loading ? (
                <div className="px-3 pt-4">
                  <h2 className="text-lg font-bold tracking-tight text-neutral-100">
                    {t("data.title")}
                  </h2>
                </div>
              ) : null}

              {loading && !snapshot ? (
                <div className="grid gap-3 border-t border-dashed border-[#222222] bg-[#0f0f0f] px-3 py-4 lg:grid-cols-2">
                  <Skeleton className="h-[320px] w-full bg-neutral-800/70" />
                  <Skeleton className="h-[320px] w-full bg-neutral-800/70" />
                </div>
              ) : view === "explorer" ? (
                <div className="border-t border-dashed border-[#222222]">
                  <RadarExplorer
                    tier={tier}
                    meta={meta}
                    filters={filters}
                    onSelectProvinceByCode={onSelectProvinceByCode}
                  />
                </div>
              ) : (
                <RadarPanels
                  tier={tier}
                  meta={meta}
                  snapshot={snapshot}
                  trend={trend}
                  topProvinces={topProvinces}
                  venueTypes={venueTypes}
                  venueTypeError={venueTypeError}
                  regionBd={regionBd}
                  regionError={regionError}
                  topPartners={topPartners}
                  chartRef={chartRef}
                  onSelectProvinceByCode={onSelectProvinceByCode}
                />
              )}
          </>
        </main>
      </div>
    </div>
  );
}
