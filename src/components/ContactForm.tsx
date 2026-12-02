// Form liên hệ (template 23, Đợt 3 FE v1): radio "I'm interested in" /
// Họ tên / Email công việc / SĐT / Công ty / "How can we help?" +
// checkbox đồng ý xử lý dữ liệu (bắt buộc). Gửi qua submitContact —
// POST /api/contact của backend (xem src/lib/api.ts), ghi vào SQLite.
// Gửi lỗi thì báo tại chỗ, không mất nội dung đã nhập.
//
// Loại yêu cầu: giá trị gửi về backend giữ nguyên tiếng Việt (đúng mẫu
// form chính thức của AWING), chỉ nhãn hiển thị dịch theo locale.
// ContactPayload của backend (src/lib/types.ts) chưa có trường company —
// công ty được kèm vào đầu message gửi đi, không đổi API BE.
"use client";

import { useState } from "react";
import { ApiError, submitContact } from "@/lib/api";
import { trackEvent } from "@/lib/tracking";
import { useLocale } from "./LocaleProvider";

const REQUEST_TYPES = [
  { value: "Liên hệ quảng cáo", labelKey: "contactPage.typeAds" },
  { value: "Hợp tác phát triển mạng lưới", labelKey: "contactPage.typeNetwork" },
  { value: "Hỗ trợ người dùng & kết nối Wi-Fi", labelKey: "contactPage.typeSupport" },
  { value: "Khác", labelKey: "contactPage.typeOther" },
] as const;

export default function ContactForm({ initialType }: { initialType?: string }) {
  const { locale, t } = useLocale();
  const [type, setType] = useState(
    REQUEST_TYPES.some((item) => item.value === initialType) ? (initialType as string) : REQUEST_TYPES[0].value,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const valid = name.trim() && email.trim() && phone.trim() && message.trim() && consent;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setStatus("sending");
    setError("");
    const body =
      company.trim() !== "" ? `Company: ${company.trim()}\n\n${message.trim()}` : message.trim();
    try {
      await submitContact({ type, name: name.trim(), email: email.trim(), phone: phone.trim(), message: body }, locale);
      setStatus("sent");
      trackEvent("contact_form_submit");
    } catch (err: unknown) {
      setStatus("error");
      setError(err instanceof ApiError ? err.message : t("common.sendFailed"));
    }
  };

  if (status === "sent") {
    return (
      <div className="h-fit rounded-2xl border border-green-200 bg-green-50 p-6">
        <p className="font-semibold text-green-700">{t("contactPage.sentTitle")}</p>
        <p className="mt-1 text-sm text-green-600">{t("contactPage.sentBody")}</p>
      </div>
    );
  }

  const inputClass =
    "mt-1 h-11 w-full rounded-lg border border-outline bg-white px-3 text-ink outline-none focus:border-brand";

  return (
    <form onSubmit={submit} id="contact-form" className="grid scroll-mt-24 gap-4 rounded-2xl bg-[#F5F6F8] p-6 sm:p-8">
      <fieldset>
        <legend className="text-sm font-medium text-ink">{t("contactPage.interestedLabel")}</legend>
        <div className="mt-2 flex flex-col gap-2">
          {REQUEST_TYPES.map((item) => (
            <label key={item.value} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="contact-type"
                value={item.value}
                checked={type === item.value}
                onChange={() => setType(item.value)}
                className="h-4 w-4 accent-[#c13732]"
              />
              {t(item.labelKey)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-email" className="text-sm font-medium text-ink">{t("form.email")}</label>
          <input id="contact-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
            className={inputClass} />
        </div>
        <div>
          <label htmlFor="contact-phone" className="text-sm font-medium text-ink">{t("form.phone")}</label>
          <input id="contact-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required
            className={inputClass} />
        </div>
        <div>
          <label htmlFor="contact-name" className="text-sm font-medium text-ink">{t("form.name")}</label>
          <input id="contact-name" type="text" value={name} onChange={(e) => setName(e.target.value)} required
            className={inputClass} />
        </div>
        <div>
          <label htmlFor="contact-company" className="text-sm font-medium text-ink">{t("contactPage.companyLabel")}</label>
          <input id="contact-company" type="text" value={company} onChange={(e) => setCompany(e.target.value)}
            className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="contact-message" className="text-sm font-medium text-ink">{t("contactPage.helpLabel")}</label>
        <textarea id="contact-message" value={message} onChange={(e) => setMessage(e.target.value)} required rows={5}
          className="mt-1 w-full rounded-lg border border-outline bg-white px-3 py-2 text-ink outline-none focus:border-brand" />
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-sm leading-5 text-ink">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          required
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#c13732]"
        />
        {t("contactPage.consentLabel")}
      </label>
      {status === "error" && <p role="alert" className="text-sm text-brand">{error}</p>}
      <button type="submit" disabled={!valid || status === "sending"}
        className="h-12 w-fit rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-muted/40">
        {status === "sending" ? t("common.sending") : t("form.send")}
      </button>
    </form>
  );
}
