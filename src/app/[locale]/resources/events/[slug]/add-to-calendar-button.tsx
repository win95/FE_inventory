// Nút tải .ics ở hero trang chi tiết — dùng chung logic tạo file .ics với
// EventRegistrationForm (không nhân đôi code tạo lịch).
"use client";

import { Button } from "@/components/ui";
import { downloadEventIcs } from "@/components/EventRegistrationForm";
import { useLocale } from "@/components/LocaleProvider";

export default function AddToCalendarButton({
  slug,
  title,
  startDate,
  endDate,
}: {
  slug: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
}) {
  const { t } = useLocale();
  return (
    <Button type="button" variant="outline" size="lg" onClick={() => downloadEventIcs({ slug, title, startDate, endDate })}>
      {t("event.addToCalendar")}
    </Button>
  );
}
