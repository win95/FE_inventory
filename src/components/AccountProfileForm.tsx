// Form hồ sơ trên tab Profile (FE 69, Đợt 4; template 26).
//
// Ghi qua route handler /api/account/profile (xem src/lib/account.ts) —
// trình duyệt không giữ BE JWT. Work email chỉ đọc (BE không cho sửa
// email qua PATCH /v1/me). Regions nhập dạng chuỗi cách nhau bằng dấu
// phẩy rồi tách thành mảng khi lưu. Sau khi lưu thành công thì
// router.refresh() để server load lại hồ sơ + grants (quyền chỉ tích
// luỹ: thêm ngành/khu vực mới thì seed grant mới).
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteAccount, updateProfile } from "@/lib/account";
import { notifyAuthChange } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { withLocale } from "@/lib/i18n";
import type { MeProfile } from "@/lib/types";
import { useLocale } from "./LocaleProvider";

export default function AccountProfileForm({ profile }: { profile: MeProfile }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [name, setName] = useState(profile.name ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [company, setCompany] = useState(profile.company ?? "");
  const [industry, setIndustry] = useState(profile.industry ?? "");
  const [regionsText, setRegionsText] = useState(profile.regions.join(", "));
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteState, setDeleteState] = useState<"idle" | "deleting" | "error">("idle");

  const onSave = () => {
    setSaveState("saving");
    const regions = regionsText
      .split(",")
      .map((r) => r.trim())
      .filter((r) => r.length > 0);
    const trimmed = (v: string): string | null => {
      const s = v.trim();
      return s.length > 0 ? s : null;
    };
    updateProfile({
      name: trimmed(name),
      phone: trimmed(phone),
      company: trimmed(company),
      industry: trimmed(industry),
      regions,
    })
      .then(() => {
        setSaveState("saved");
        router.refresh();
      })
      .catch(() => {
        setSaveState("error");
      });
  };

  const onDelete = () => {
    setDeleteState("deleting");
    deleteAccount()
      .then(() => {
        notifyAuthChange();
        router.push(withLocale("/", locale));
        router.refresh();
      })
      .catch(() => {
        setDeleteState("error");
      });
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-extrabold text-ink">{t("account.profile")}</h2>
      {profile.emailVerified === false && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          {t("auth.accountNotVerified")}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-name" className="text-sm font-semibold text-ink">
            {t("form.name")}
          </label>
          <input
            id="account-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-email" className="text-sm font-semibold text-ink">
            {t("account.workEmail")}
          </label>
          <input
            id="account-email"
            type="email"
            value={profile.email}
            readOnly
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-neutral-500 outline-none"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-phone" className="text-sm font-semibold text-ink">
            {t("form.phone")}
          </label>
          <input
            id="account-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-company" className="text-sm font-semibold text-ink">
            {t("lead.company")}
          </label>
          <input
            id="account-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-industry" className="text-sm font-semibold text-ink">
            {t("lead.industry")}
          </label>
          <input
            id="account-industry"
            type="text"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="account-regions" className="text-sm font-semibold text-ink">
            {t("lead.regions")}
          </label>
          <input
            id="account-regions"
            type="text"
            value={regionsText}
            onChange={(e) => setRegionsText(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand"
          />
          <span className="text-xs text-neutral-500">{t("account.regionsHint")}</span>
        </div>
      </div>
      <p className="text-sm text-neutral-500">{t("account.unlockNote")}</p>
      <div>
        <button
          type="button"
          onClick={onSave}
          disabled={saveState === "saving"}
          className="h-12 rounded-full bg-brand px-6 text-[15px] font-bold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saveState === "saving" ? t("account.profileSaving") : t("account.profileSave")}
        </button>
      </div>
      {saveState === "saved" && (
        <p role="status" className="text-sm text-ink">
          {t("account.profileSaved")}
        </p>
      )}
      {saveState === "error" && (
        <p role="alert" className="text-sm text-brand">
          {t("account.profileSaveError")}
        </p>
      )}
      <h2 className="mt-4 text-lg font-bold text-ink">{t("auth.accountGrants")}</h2>
      {profile.grants.length === 0 ? (
        <p className="text-sm text-neutral-500">{t("auth.accountNoGrants")}</p>
      ) : (
        <ul className="grid gap-2">
          {profile.grants.map((g) => (
            <li key={`${g.dimension}:${g.value}`} className="text-sm text-neutral-500">
              {g.dimension}: {g.value}
              {g.grantedAt ? ` · ${formatDate(g.grantedAt, locale)}` : ""}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4">
        <a
          href="/api/account/export?format=json"
          download
          className="inline-flex h-11 items-center rounded-full border border-ink px-5 text-sm font-semibold text-ink"
        >
          {t("account.exportData")}
        </a>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-11 rounded-full border border-brand bg-white px-5 text-sm font-semibold text-brand"
          >
            {t("account.deleteAccount")}
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-3">
            <span className="max-w-md text-sm text-neutral-500">{t("account.deleteAccountWarning")}</span>
            <button
              type="button"
              onClick={onDelete}
              disabled={deleteState === "deleting"}
              className="h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteState === "deleting" ? t("account.deleting") : t("account.deleteAccountConfirm")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={deleteState === "deleting"}
              className="h-11 rounded-full border border-border px-5 text-sm text-neutral-500 hover:text-ink disabled:opacity-50"
            >
              {t("account.cancel")}
            </button>
          </span>
        )}
      </div>
      {deleteState === "error" && (
        <p role="alert" className="text-sm text-brand">
          {t("account.deleteAccountError")}
        </p>
      )}
    </div>
  );
}
