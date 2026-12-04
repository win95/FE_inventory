// Moment picker — chương 02 report story (template 15, interactive).
// Chọn 1 khung giờ trong ngày → hiện chi tiết moment + minh họa tĩnh.
// Minh họa là ảnh tĩnh từ block-moments (field image, optional); KHÔNG dùng
// Lottie lúc này (chưa thêm dep) — khi chưa có ảnh thì hiện panel trung tính.
"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale } from "@/components/LocaleProvider";
import type { ReportMoment } from "./report-blocks";

export default function MomentPicker({ moments }: { moments: ReportMoment[] }) {
  const { t } = useLocale();
  const [selected, setSelected] = useState(0);
  const safe = Math.min(selected, moments.length - 1);
  const cur = moments[safe];
  if (!cur) return null;

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label={t("res.reportMomentsLabel")} className="flex flex-wrap gap-2">
        {moments.map((m, i) => {
          const active = i === safe;
          return (
            <button
              key={`${m.time}-${m.name}`}
              type="button"
              onClick={() => setSelected(i)}
              aria-pressed={active}
              className={`inline-flex min-h-11 flex-col items-start rounded-lg border px-4 py-2 text-left ${
                active ? "border-[#10AD5E] bg-white" : "border-border bg-white/60"
              }`}
            >
              <span className="text-sm leading-5 font-bold text-ink">{m.time || m.name}</span>
              {m.time && m.name ? <span className="text-xs leading-4 text-neutral-500">{m.name}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-72 flex-1 flex-col gap-2">
          <p className="text-lg leading-7 font-bold text-ink">
            {cur.time ? `${cur.time} · ` : ""}
            {cur.name}
            {cur.where ? `: ${cur.where}` : ""}
          </p>
          {cur.text ? <p className="text-base leading-7 text-neutral-500">{cur.text}</p> : null}
        </div>
        <div className="flex min-w-72 flex-1 items-center justify-center rounded-xl border border-border bg-surface px-4 py-8 text-center">
          {cur.imageUrl ? (
            <div className="relative aspect-[16/9] max-h-64 w-full overflow-hidden rounded-lg">
              <Image
                src={cur.imageUrl}
                alt={cur.where || cur.name}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          ) : (
            <p className="text-sm leading-5 text-neutral-500">
              {cur.where || cur.name}
              <span className="block text-xs">{t("res.reportMomentsStaticNote")}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
