// Form tạo tài khoản từ lead (FE 66, R2-3).
//
// Lead token lấy từ ?token= trên URL (LeadForm gắn vào link "Tạo tài
// khoản" sau khi verify) hoặc localStorage do LeadForm lưu sau verify
// (khóa `awing_lead_token` — đọc lúc submit, không đọc lúc render).
// POST /v1/accounts kèm lead token: BE lũy đẳng — lead đã convert bởi
// pipeline thì trả tài khoản đã có + đặt lại mật khẩu; thành công thì đổi
// BE JWT lấy cookie phiên rồi về /account. Không có lead token thì hiện
// hướng dẫn điền form lead trước.
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, createAccount } from "@/lib/api";
import { exchangeOidcToken } from "@/lib/auth";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";
import { Input } from "./ui";
import { LEAD_TOKEN_STORAGE_KEY } from "@/lib/lead-token";

export default function SignUpForm({ token }: { token: string | null }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [noToken, setNoToken] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // Token chỉ cần lúc submit: đọc ?token= (prop từ server) trước,
    // localStorage sau — không giữ token trong state/render.
    let leadToken = token;
    if (!leadToken) {
      try {
        leadToken = window.localStorage.getItem(LEAD_TOKEN_STORAGE_KEY);
      } catch {
        leadToken = null;
      }
    }
    if (!leadToken) {
      setNoToken(true);
      return;
    }
    if (password.length < 8) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (password !== confirm) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await createAccount(leadToken, { password }, locale);
      const session = await exchangeOidcToken(res.token);
      try {
        window.localStorage.removeItem(LEAD_TOKEN_STORAGE_KEY);
      } catch {
        // Bỏ qua — token lead hết hạn sau 60 phút dù còn trong storage.
      }
      if (session) {
        router.push(withLocale("/account", locale));
        router.refresh();
      } else {
        router.push(withLocale("/account/login", locale));
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.code === "ACCOUNT_EXISTS" || err.status === 409) {
          setError(t("auth.accountExists"));
        } else if (err.status === 429) {
          setError(t("auth.rateLimited"));
        } else {
          setError(err.message);
        }
      } else {
        setError(t("common.sendFailed"));
      }
    } finally {
      setBusy(false);
    }
  };

  if (noToken) {
    return (
      <div className="mt-6 grid gap-4">
        <p role="alert" className="text-sm text-neutral-500">
          {t("auth.signUpNoToken")}
        </p>
        <Link
          href={withLocale("/about/contact", locale)}
          className="inline-flex h-11 w-fit items-center rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark"
        >
          {t("auth.signUpGoLead")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <Input
        id="signup-password"
        label={t("auth.newPassword")}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        autoComplete="new-password"
      />
      <Input
        id="signup-confirm"
        label={t("auth.confirmPassword")}
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        required
        autoComplete="new-password"
      />
      {error && (
        <p role="alert" className="text-sm text-brand">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="h-11 w-fit rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-muted/40"
      >
        {busy ? t("common.sending") : t("auth.signUpButton")}
      </button>
    </form>
  );
}
