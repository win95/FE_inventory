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

// Deep link kiểu Radar (?selected=province-<mã>|culture-<qid>) — mã ngữ nghĩa, không tọa độ thô.
type SelectedParam =
  | { kind: "province"; id: string }
  | { kind: "culture"; id: string };
function parseSelectedParam(raw: string | null): SelectedParam | null {
  if (!raw) return null;
  const dash = raw.indexOf("-");
  if (dash <= 0) return null;
  const kind = raw.slice(0, dash);
  const id = raw.slice(dash + 1);
  if (!id || (kind !== "province" && kind !== "culture")) return null;
  return { kind, id };
}
function encodeSelectedParam(sel: MapSelection): string | null {
  if (!sel) return null;
  if (sel.kind === "province") return `province-${sel.code}`;
  if (sel.kind === "culture") return `culture-${sel.point.qid}`;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cultureError, setCultureError] = useState<string | null>(null);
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

  const selection = useDataDashboard((s) => s.selection);
  const select = useDataDashboard((s) => s.select);
  const layers = useDataDashboard((s) => s.layers);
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
    setError(null);
    setCultureError(null);
    setVenueTypeError(null);
    setRegionError(null);
    setLoading(true);
  }

  // ?view=methodology cũ (đã bỏ) rớt về overview nhờ parseDashboardView.
  const view = parseDashboardView(searchParams.get("view"));
  const filters: DataFilterValues = useMemo(
    () => parseFilterValues(searchParams, tier),
    [searchParams, tier],
  );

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

  // Giữ params mới nhất đã phát hành: patch liên tiếp (vd search ghi
  // province rồi effect ghi selected) không ghi đè nhau khi router chưa commit.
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
      latestParamsRef.current = new URLSearchParams(next.toString());
      lastIssuedParamsRef.current = next.toString();
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const onViewChange = useCallback(
    (v: DashboardView) => setParams({ view: v === "overview" ? null : v }),
    [setParams],
  );

  const onFilterChange = useCallback(
    (patch: Partial<DataFilterValues>) => {
      // Chỉ đụng tới key có trong patch — key không có giữ nguyên trên URL
      // (đổi số ngày không được xóa region/venue_type/province và ngược lại).
      const next: Record<string, string | null> = {};
      if ("days" in patch) next.days = patch.days != null ? String(patch.days) : null;
      if ("region" in patch) next.region = patch.region ?? null;
      if ("venue_type" in patch) next.venue_type = patch.venue_type ?? null;
      if ("province" in patch) next.province = patch.province ?? null;
      if ("culture_type" in patch)
        next.culture_type = patch.culture_type ?? null;
      setParams(next);
    },
    [setParams],
  );

  const onSelectProvince = useCallback(
    (province: ProvinceDatum) => {
      select({
        kind: "province",
        code: province.code,
        label: province.label,
        views: province.views,
        places: province.places,
        sharePct: province.sharePct,
      });
      setFlyTo(province.code);
    },
    [select],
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
    [provinceData, topProvinces, totalTopViews],
  );

  // Bấm hàng Top tỉnh → tra tỉnh theo mã rồi chọn + bay tới (giống hệt bấm polygon tỉnh).
  const onSelectProvinceByCode = useCallback(
    (code: string) => {
      const b = resolveProvince(code);
      if (b) onSelectProvince(b);
    },
    [resolveProvince, onSelectProvince],
  );

  // Bấm marker điểm văn hóa → mở panel chi tiết (tên, loại, tỉnh,
  // đơn vị hành chính, link Wikidata + attribution).
  const onSelectCulture = useCallback(
    (p: CulturePoint) => {
      select({ kind: "culture", point: p });
    },
    [select],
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

  // Deep link: selection đổi thì URL đổi theo, đóng panel thì param mất. — router call
  useEffect(() => {
    const current = searchParams.get("selected");
    const next = encodeSelectedParam(shownSelection);
    if (current === next) return;
    // Chưa restore xong thì đừng xóa param (dữ liệu chưa tải, xóa rồi không mở lại được). — router call
    if (next === null && current !== null && restoredFor.current !== current)
      return;
    setParams({ selected: next });
  }, [shownSelection, searchParams, setParams]);

  // Mở link deep link: dữ liệu tải xong thì chọn + bay tới tỉnh / mở panel điểm văn hóa.
  useEffect(() => {
    const raw = searchParams.get("selected");
    if (!raw || raw === restoredFor.current) return;
    if (encodeSelectedParam(selection) === raw) {
      restoredFor.current = raw;
      return;
    }
    const parsed = parseSelectedParam(raw);
    if (!parsed) {
      restoredFor.current = raw;
      setParams({ selected: null }); // Param sai định dạng — dọn khỏi URL. — router call
      return;
    }
    if (parsed.kind === "province") {
      if (!topProvinces) return; // Chưa tải B4 — chờ, không dọn vội.
      const b = resolveProvince(parsed.id);
      if (!b) {
        restoredFor.current = raw; // Mã/tên tỉnh không khớp dữ liệu — bỏ qua.
        setParams({ selected: null }); // Dọn param không khôi phục được khỏi URL. — router call
        return;
      }
      restoredFor.current = raw;
      onSelectProvince(b);
      return;
    }
    const p = (culturePoints?.points ?? []).find((x) => x.qid === parsed.id);
    if (!p) {
      if (culturePoints) {
        restoredFor.current = raw; // QID không có trong dữ liệu đã tải — bỏ qua.
        setParams({ selected: null }); // Dọn param không khôi phục được khỏi URL. — router call
      }
      return;
    }
    restoredFor.current = raw;
    onSelectCulture(p);
  }, [
    searchParams,
    topProvinces,
    resolveProvince,
    culturePoints,
    selection,
    onSelectProvince,
    onSelectCulture,
    setParams,
  ]);

  const onSearchProvince = useCallback(
    (code: string) => {
      const b = resolveProvince(code);
      if (b) onSelectProvince(b);
      onFilterChange({ province: code });
    },
    [resolveProvince, onSelectProvince, onFilterChange],
  );

  const onFilterProvince = useCallback(
    (code: string) => {
      onFilterChange({ province: code });
      if (view !== "overview") onViewChange("overview");
    },
    [onFilterChange, onViewChange, view],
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
              <div className="relative h-[420px] min-h-[360px] md:h-[44vh] md:min-h-[360px]">
                <RadarMap
                  provinces={provinceData}
                  showProvinceBubbles={false}
                  culturePoints={shownCulturePoints}
                  showCulture={layers.culture}
                  flyToProvince={flyTo}
                  selection={shownSelection}
                  onSelectProvince={onSelectProvince}
                  onSelectCulture={onSelectCulture}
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
                  <RadarExplorer tier={tier} meta={meta} filters={filters} />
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
