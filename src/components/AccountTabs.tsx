// 4 tab tài khoản (FE 69, Đợt 4; template 26): Saved views / History /
// Documents / Profile — chuyển tab phía client, dữ liệu load phía server
// (page.tsx server component fetch cả 4 rồi truyền xuống đây).
//
// Saved views: nút Open mở /network với filter của view. filters_json
// của BE là dict tự do (chưa có writer nào ở FE định nghĩa shape chuẩn),
// nên chỉ map các key mà /network hiểu (?view=&days=&region=&venue_type=
// &province=&res= — xem parseFilterValues trong DataFilters); key lạ thì
// bỏ qua, không có key nào map được thì Open mở /network chung.
// Documents: BE chỉ trả resourceType/resourceSlug/viewedAt (không có URL
// tải) nên chỉ link khi loại tài liệu map được với route có sẵn
// (report, case-study); loại khác hiện dạng text. Không hiện ghi chú
// hết hạn/quota vì API không trả các số đó.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AccountProfileForm from "./AccountProfileForm";
import { useLocale } from "./LocaleProvider";
import { deleteSavedView } from "@/lib/account";
import { formatDate, formatDateTime } from "@/lib/format";
import { withLocale } from "@/lib/i18n";
import type {
  DocumentsResponse,
  HistoryResponse,
  MeProfile,
  SavedViewsResponse,
} from "@/lib/types";

type TabId = "saved" | "history" | "documents" | "profile";

const DAY_OPTIONS = [7, 30, 90, 365];
const VIEW_OPTIONS = ["overview", "explorer", "heatmap"];

/** Tóm tắt dict filters thành chuỗi đọc được (key: value; mảng nối dấu phẩy). */
function formatFilters(filters: Record<string, unknown>): string {
  return Object.entries(filters)
    .map(([key, value]) => {
      if (Array.isArray(value)) return `${key}: ${value.map(String).join(", ")}`;
      if (value === null || value === undefined) return key;
      if (typeof value === "object") return `${key}: ${JSON.stringify(value)}`;
      return `${key}: ${String(value)}`;
    })
    .join(" · ");
}

/** Map filters của view đã lưu sang query param /network (chỉ key đã biết). */
function viewUrl(filters: Record<string, unknown>, locale: "vi" | "en"): string {
  const base = withLocale("/network", locale);
  const params = new URLSearchParams();
  const view = filters.view;
  if (typeof view === "string" && VIEW_OPTIONS.includes(view)) params.set("view", view);
  const days = filters.days;
  const daysNum = typeof days === "number" ? days : Number(days);
  if (Number.isInteger(daysNum) && DAY_OPTIONS.includes(daysNum)) {
    params.set("days", String(daysNum));
  }
  for (const key of ["region", "venue_type", "province", "res"]) {
    const value = filters[key];
    if (typeof value === "string" && value.length > 0) params.set(key, value);
  }
  const qs = params.toString();
  return qs.length > 0 ? `${base}?${qs}` : base;
}

/** Link tới tài liệu khi loại của nó map được với route có sẵn. */
function documentHref(
  resourceType: string | null,
  resourceSlug: string | null,
  locale: "vi" | "en",
): string | null {
  if (!resourceSlug) return null;
  if (resourceType === "report") {
    return withLocale(`/resources/report/${encodeURIComponent(resourceSlug)}`, locale);
  }
  if (resourceType === "case-study" || resourceType === "case_study") {
    return withLocale(`/case-studies/${encodeURIComponent(resourceSlug)}`, locale);
  }
  return null;
}

export default function AccountTabs({
  profile,
  views,
  history,
  documents,
}: {
  profile: MeProfile;
  views: SavedViewsResponse;
  history: HistoryResponse;
  documents: DocumentsResponse;
}) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("saved");
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [viewStatus, setViewStatus] = useState<"idle" | "deleted" | "error">("idle");

  const tabs: { id: TabId; label: string; count: number | null }[] = [
    { id: "saved", label: t("account.savedViews"), count: views.total },
    { id: "history", label: t("account.history"), count: history.total },
    { id: "documents", label: t("account.documents"), count: documents.total },
    { id: "profile", label: t("account.profile"), count: null },
  ];

  const onDeleteView = (viewId: number) => {
    deleteSavedView(viewId)
      .then(() => {
        setConfirmingDeleteId(null);
        setViewStatus("deleted");
        router.refresh();
      })
      .catch(() => {
        setConfirmingDeleteId(null);
        setViewStatus("error");
      });
  };

  return (
    <div className="mt-6 flex flex-wrap items-start gap-8">
      <nav aria-label={t("account.profile")} className="flex min-w-55 flex-1 flex-col gap-1">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            aria-current={tab === tb.id ? "page" : undefined}
            onClick={() => setTab(tb.id)}
            className={`flex min-h-12 items-center justify-between rounded-lg px-4 text-left text-[15px] font-semibold ${
              tab === tb.id ? "bg-tile text-brand" : "bg-transparent text-ink"
            }`}
          >
            {tb.label}
            {tb.count !== null && <span className="text-[13px] text-neutral-500">{tb.count}</span>}
          </button>
        ))}
      </nav>
      <section className="min-w-0 flex-[999_1_600px]">
        {tab === "saved" && (
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold text-ink">{t("account.savedViews")}</h2>
            {viewStatus === "deleted" && (
              <p role="status" className="text-sm text-ink">
                {t("account.viewDeleted")}
              </p>
            )}
            {viewStatus === "error" && (
              <p role="alert" className="text-sm text-brand">
                {t("account.viewDeleteError")}
              </p>
            )}
            {views.views.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("account.savedViewsEmpty")}</p>
            ) : (
              views.views.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-border p-4 sm:p-5"
                >
                  <span className="flex min-w-80 flex-1 flex-col gap-1">
                    <a
                      href={viewUrl(v.filters, locale)}
                      className="text-[17px] font-bold text-ink no-underline"
                    >
                      {v.name ?? t("account.savedViews")}
                    </a>
                    {Object.keys(v.filters).length > 0 && (
                      <span className="text-sm text-neutral-500">
                        {t("account.filters")}: {formatFilters(v.filters)}
                      </span>
                    )}
                  </span>
                  <span className="text-[13px] text-neutral-500">
                    {t("account.savedOn", { date: formatDate(v.createdAt, locale) })}
                  </span>
                  <span className="flex gap-1.5">
                    <a
                      href={viewUrl(v.filters, locale)}
                      className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-[13px] font-bold text-white no-underline"
                    >
                      {t("account.open")}
                    </a>
                    {confirmingDeleteId === v.id ? (
                      <span className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDeleteView(v.id)}
                          className="h-10 rounded-full bg-brand px-4 text-[13px] font-bold text-white"
                        >
                          {t("account.deleteViewConfirmButton")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteId(null)}
                          className="h-10 rounded-full border border-border px-4 text-[13px] text-neutral-500"
                        >
                          {t("account.cancel")}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`${t("account.delete")} ${v.name ?? ""}`.trim()}
                        title={t("account.deleteViewConfirm")}
                        onClick={() => setConfirmingDeleteId(v.id)}
                        className="h-10 w-10 rounded-full border border-border bg-white text-ink"
                      >
                        ×
                      </button>
                    )}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
        {tab === "history" && (
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold text-ink">{t("account.history")}</h2>
            {history.history.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("account.historyEmpty")}</p>
            ) : (
              <ul className="list-none p-0">
                {history.history.map((h, i) => (
                  <li
                    key={`${h.endpoint}:${h.viewedAt}:${i}`}
                    className="flex justify-between gap-4 border-b border-border py-3.5 text-[15px]"
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="font-semibold text-ink">{h.endpoint}</span>
                      {Object.keys(h.filters).length > 0 && (
                        <span className="text-sm text-neutral-500">
                          {t("account.filters")}: {formatFilters(h.filters)}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-neutral-500 tabular-nums">
                      {formatDateTime(h.viewedAt, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {tab === "documents" && (
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-extrabold text-ink">{t("account.documents")}</h2>
            {documents.documents.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("account.documentsEmpty")}</p>
            ) : (
              documents.documents.map((d, i) => {
                const href = documentHref(d.resourceType, d.resourceSlug, locale);
                const title = [d.resourceType, d.resourceSlug].filter(Boolean).join(" · ") || "—";
                return (
                  <div
                    key={`${d.resourceType}:${d.resourceSlug}:${d.viewedAt}:${i}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 sm:p-5"
                  >
                    <span className="flex flex-col gap-0.5">
                      <span className="font-bold text-ink">{title}</span>
                      <span className="text-[13px] text-neutral-500">
                        {t("account.viewedOn", { date: formatDateTime(d.viewedAt, locale) })}
                      </span>
                    </span>
                    {href && (
                      <a href={href} className="text-sm font-bold text-brand">
                        {t("account.open")}
                      </a>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
        {tab === "profile" && <AccountProfileForm profile={profile} />}
      </section>
    </div>
  );
}
