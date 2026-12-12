// Bộ lọc chung cho trang Data (FE 56): thời gian / khu vực / loại địa
// điểm / tỉnh — đồng bộ URL (router.replace), copy URL mở lại đúng view.
// Danh sách lựa chọn lấy từ /v1/meta (DỮ LIỆU, không hardcode); khoảng
// ngày theo tầng (guest 7/30, lead +90, account +365) — server clamp
// nếu URL vượt tầng, trang hiện note clamped.

"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { DataTier, MetaResponse } from "@/lib/data-api";
import { CULTURE_TYPES, isCultureType, TIER_MAX_DAYS } from "@/lib/data-api";
import { useOpenLead } from "../LeadContext";
import { useLocale } from "../LocaleProvider";
import { LockIcon } from "./LockedCard";

export interface DataFilterValues {
  days: number;
  region: string;
  venue_type: string;
  province: string;
  /** Loại hình văn hóa (Wikidata) — taxonomy riêng, KHÔNG dùng
      venue_type. Mở cho mọi tầng, kể cả guest. */
  culture_type: string;
}

const DAY_OPTIONS = [7, 30, 90, 365];

/** Nhãn i18n cho 5 slug loại hình văn hóa (dùng chung TopBar, Map,
    DetailPanel — một chỗ duy nhất map slug → key dịch). `as const` để
    giá trị là literal key, gán được cho DictKey của t(). */
export const CULTURE_TYPE_LABEL_KEYS = {
  heritage: "data.cultureType.heritage",
  museum: "data.cultureType.museum",
  craft_village: "data.cultureType.craft_village",
  festival: "data.cultureType.festival",
  community: "data.cultureType.community",
} as const;
const DAY_LABEL_KEYS = {
  7: "data.filterDays7",
  30: "data.filterDays30",
  90: "data.filterDays90",
  365: "data.filterDays365",
} as const;

/** Selector cửa sổ hiện đủ 7/30/90/365; mốc vượt tier hiện khóa, bấm mở form lead. */
export function DayWindowSelector({
  tier,
  days,
  onChange,
  dark,
}: {
  tier: DataTier;
  days: number;
  onChange: (days: number) => void;
  dark?: boolean;
}) {
  const { t } = useLocale();
  const openLead = useOpenLead();
  const maxDays = TIER_MAX_DAYS[tier];
  return (
    <div
      role="group"
      aria-label={t("data.filterTime")}
      className={`inline-flex overflow-hidden rounded-md border ${
        dark ? "border-neutral-700 bg-neutral-900" : "border-gray-300 bg-white"
      }`}
    >
      {DAY_OPTIONS.map((d) => {
        const locked = d > maxDays;
        const active = days === d && !locked;
        return (
          <button
            key={d}
            type="button"
            aria-pressed={active}
            aria-label={
              locked
                ? `${t(DAY_LABEL_KEYS[d as keyof typeof DAY_LABEL_KEYS])} (${t("data.locked")})`
                : t(DAY_LABEL_KEYS[d as keyof typeof DAY_LABEL_KEYS])
            }
            title={locked ? t("data.unlockCta") : undefined}
            onClick={() =>
              locked ? openLead(`data-window-${d}`) : onChange(d)
            }
            className={`flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap ${
              active
                ? dark
                  ? "bg-neutral-700 font-semibold text-neutral-100"
                  : "bg-gray-900 font-semibold text-white"
                : locked
                  ? dark
                    ? "border-dashed text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300"
                    : "text-gray-400 hover:bg-gray-50 hover:text-gray-600"
                  : dark
                    ? "text-neutral-300 hover:bg-neutral-800"
                    : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            {locked ? <LockIcon className="h-3 w-3" /> : null}
            {t(DAY_LABEL_KEYS[d as keyof typeof DAY_LABEL_KEYS])}
          </button>
        );
      })}
    </div>
  );
}

export function parseFilterValues(
  search: URLSearchParams,
  tier: DataTier,
): DataFilterValues {
  const maxDays = TIER_MAX_DAYS[tier];
  const rawDays = Number(search.get("days") ?? "");
  const days =
    DAY_OPTIONS.includes(rawDays) && rawDays <= maxDays
      ? rawDays
      : Math.min(30, maxDays);
  return {
    days,
    region: search.get("region") ?? "",
    // Lọc theo loại địa điểm cùng quyền với breakdown by=venue_type (lead
    // trở lên) — BE trả 403 cho khách, nên khách bỏ qua ?venue_type=.
    venue_type: tier === "guest" ? "" : (search.get("venue_type") ?? ""),
    province: search.get("province") ?? "",
    // Loại hình văn hóa mở cho mọi tầng (kể cả guest); slug lạ → bỏ.
    culture_type: isCultureType(search.get("culture_type") ?? "")
      ? (search.get("culture_type") as string)
      : "",
  };
}

/** Query string đồng bộ với URL /data và /data/embed (?days=&region=&venue_type=&province=&culture_type=). */
export function filterSearchParams(values: DataFilterValues): string {
  const next = new URLSearchParams();
  if (values.days !== 30) next.set("days", String(values.days));
  if (values.region) next.set("region", values.region);
  if (values.venue_type) next.set("venue_type", values.venue_type);
  if (values.province) next.set("province", values.province);
  if (values.culture_type) next.set("culture_type", values.culture_type);
  return next.toString();
}

/** Chuỗi truy vấn cho filter (dùng khi gọi API: from/to tính từ days). */
export function filterQuery(values: DataFilterValues): {
  from: string;
  to: string;
} {
  const to = new Date();
  const from = new Date(to.getTime() - (values.days - 1) * 24 * 60 * 60 * 1000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(from), to: iso(to) };
}

export default function DataFilters({
  meta,
  tier,
  values,
}: {
  meta: MetaResponse | null;
  tier: DataTier;
  values: DataFilterValues;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const set = (patch: Partial<DataFilterValues>) => {
    const next = new URLSearchParams(searchParams.toString());
    const merged: DataFilterValues = { ...values, ...patch };
    if (merged.days !== 30) next.set("days", String(merged.days));
    else next.delete("days");
    if (merged.region) next.set("region", merged.region);
    else next.delete("region");
    if (merged.venue_type) next.set("venue_type", merged.venue_type);
    else next.delete("venue_type");
    if (merged.province) next.set("province", merged.province);
    else next.delete("province");
    if (merged.culture_type) next.set("culture_type", merged.culture_type);
    else next.delete("culture_type");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const selectClass =
    "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900";
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1 text-xs font-medium text-gray-600">
        {t("data.filterTime")}
        <DayWindowSelector
          tier={tier}
          days={values.days}
          onChange={(days) => set({ days })}
        />
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
        {t("data.filterRegion")}
        <select
          value={values.region}
          onChange={(e) => set({ region: e.target.value })}
          className={selectClass}
          aria-label={t("data.filterRegion")}
        >
          <option value="">{t("data.filterAllRegions")}</option>
          {(meta?.dimensions.regions ?? []).map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
        {t("data.filterVenueType")}
        <select
          value={values.venue_type}
          onChange={(e) => set({ venue_type: e.target.value })}
          className={selectClass}
          aria-label={t("data.filterVenueType")}
        >
          <option value="">{t("data.filterAllVenueTypes")}</option>
          {(meta?.dimensions.venue_types ?? []).map((v) => (
            <option key={v.code} value={v.code}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
        {t("data.filterProvince")}
        <select
          value={values.province}
          onChange={(e) => set({ province: e.target.value })}
          className={selectClass}
          aria-label={t("data.filterProvince")}
        >
          <option value="">{t("data.filterAllProvinces")}</option>
          {(meta?.dimensions.provinces ?? []).map((p) => (
            <option key={p.code} value={p.code}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-gray-600">
        {t("data.filterCultureType")}
        <select
          value={values.culture_type}
          onChange={(e) => set({ culture_type: e.target.value })}
          className={selectClass}
          aria-label={t("data.filterCultureType")}
        >
          <option value="">{t("data.filterAllCultureTypes")}</option>
          {CULTURE_TYPES.map((ct) => (
            <option key={ct} value={ct}>
              {t(CULTURE_TYPE_LABEL_KEYS[ct])}
            </option>
          ))}
        </select>
      </label>
      {(values.region || values.venue_type || values.province || values.culture_type || values.days !== 30) && (
        <button
          type="button"
          onClick={() => set({ days: 30, region: "", venue_type: "", province: "", culture_type: "" })}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          {t("data.filterReset")}
        </button>
      )}
    </div>
  );
}
