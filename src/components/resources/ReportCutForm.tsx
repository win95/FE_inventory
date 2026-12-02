// Form "Nhận bản báo cáo theo ngành" — section download của report story
// (template 15). KHUNG CHƯA NỐI BE: chưa có endpoint gửi bản report theo
// ngành/khu vực qua email (không dùng /api/leads — đó là flow lead + OTP —
// cũng không dùng /api/newsletter — đó là đăng ký nhận tin). Submit chỉ hiện
// thông báo chưa kết nối, không gửi dữ liệu đi đâu. Khi BE có endpoint phù
// hợp thì nối tại onSubmit này (xem báo cáo cuối Đợt 2).
"use client";

import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";

export default function ReportCutForm({ industries, reportTitle }: { industries: string[]; reportTitle: string }) {
  const { t } = useLocale();
  const [submitted, setSubmitted] = useState(false);
  const REGIONS = [
    { value: "vn", label: t("res.marketVn") },
    { value: "global", label: t("res.marketGlobal") },
    { value: "id", label: t("res.marketId") },
    { value: "th", label: t("res.marketTh") },
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
      }}
      className="flex max-w-2xl flex-col gap-4"
    >
      <p className="text-base leading-7 text-neutral-500">
        {t("res.reportDownloadText", { reportTitle })}
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-52 flex-1 flex-col gap-1.5 text-sm font-semibold text-ink">
          {t("res.reportFormIndustry")}
          <select name="industry" required className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium">
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
            <option value="other">{t("res.reportFormOther")}</option>
          </select>
        </label>
        <label className="flex min-w-52 flex-1 flex-col gap-1.5 text-sm font-semibold text-ink">
          {t("res.reportFormRegion")}
          <select name="region" required className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium">
            {REGIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
        {t("res.reportFormEmail")}
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="ban@congty.com"
          className="h-11 rounded-md border border-neutral-400 bg-white px-3 font-medium outline-none placeholder:text-neutral-500"
        />
      </label>
      <div>
        <button
          type="submit"
          className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-bold text-white"
        >
          {t("res.reportFormSubmit")}
        </button>
      </div>
      {submitted ? (
        <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm leading-5 text-ink">
          {t("res.reportFormNotConnected")}
        </p>
      ) : null}
    </form>
  );
}
