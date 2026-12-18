// Form đăng nhập tài khoản website (FE 67, R2-3).
//
// - Email + mật khẩu → POST /api/auth/login (route handler gọi BE direct
//   grant, đặt cookie httpOnly) → chuyển tới ?next= hoặc /account.
// - "Quên mật khẩu" → POST /v1/auth/forgot-password (200 generic, không
//   lộ user có tồn tại không).
// - "Đăng nhập bằng Keycloak" → điều hướng đầy đủ tới OIDC authorize của
//   BE (qua BFF); callback về FE kèm ?auth_token=, AuthSession đổi lấy
//   cookie (xem lib/auth.ts). <a> thay vì <Link>: OAuth không được
//   prefetch / client-side routing.
// - "Khách hàng AWING (ACM/AAP)" mờ "Sắp có" — SSO ở R4, chưa có OIDC.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, forgotPassword } from "@/lib/api";
import { loginAccount } from "@/lib/auth";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";
import { Input } from "./ui";

export default function SignInForm({ next }: { next: string | null }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : null;

  const mapError = (err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.code === "INVALID_CREDENTIALS" || err.status === 401) {
        return t("auth.invalidCredentials");
      }
      if (err.status === 429) return t("auth.rateLimited");
      if (err.status === 503 || err.code === "KEYCLOAK_UNAVAILABLE") {
        return t("auth.serviceUnavailable");
      }
      return err.message;
    }
    return t("common.sendFailed");
  };

  const submitLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) return;
    setError("");
    setBusy(true);
    try {
      await loginAccount(email.trim(), password);
      router.push(safeNext ?? withLocale("/account", locale));
      router.refresh();
    } catch (err: unknown) {
      setError(mapError(err));
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    setError("");
    setBusy(true);
    try {
      await forgotPassword(email.trim(), locale);
      setForgotSent(true);
    } catch (err: unknown) {
      setError(mapError(err));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "forgot") {
    return (
      <div className="mt-6 grid gap-4">
        <p className="text-sm text-neutral-500">{t("auth.forgotBody")}</p>
        {forgotSent ? (
          <>
            <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              {t("auth.forgotSent")}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setForgotSent(false);
              }}
              className="h-11 w-fit rounded-lg border border-border px-4 text-sm text-neutral-500 hover:text-ink"
            >
              {t("auth.backToSignIn")}
            </button>
          </>
        ) : (
          <form onSubmit={submitForgot} className="grid gap-4">
            <Input
              id="forgot-email"
              label={t("auth.email")}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            {error && (
              <p role="alert" className="text-sm text-brand">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy}
                className="h-11 rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-muted/40"
              >
                {busy ? t("common.sending") : t("auth.sendEmail")}
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className="h-11 rounded-lg border border-border px-4 text-sm text-neutral-500 hover:text-ink"
              >
                {t("auth.signInButton")}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-4">
      <form onSubmit={submitLogin} className="grid gap-4">
        <Input
          id="signin-email"
          label={t("auth.email")}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
        <Input
          id="signin-password"
          label={t("auth.password")}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
        {error && (
          <p role="alert" className="text-sm text-brand">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="h-11 rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-muted/40"
          >
            {busy ? t("common.sending") : t("auth.signInButton")}
          </button>
          <button
            type="button"
            onClick={() => setMode("forgot")}
            className="text-sm text-neutral-500 underline hover:text-ink"
          >
            {t("auth.forgotPassword")}
          </button>
        </div>
      </form>
      <div className="border-t border-border pt-4">
        <p className="text-sm text-neutral-500">{t("auth.signInKeycloak")}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {/* OAuth phải là điều hướng đầy đủ của trình duyệt (không prefetch,
              không client-side routing): <Link> sẽ prefetch URL đăng nhập. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/api/backend/api/auth/keycloak"
            className="rounded-lg border border-border px-4 py-2.5 text-sm text-neutral-500 hover:text-ink"
          >
            {t("auth.signInKeycloak")}
          </a>
          <span
            title={t("auth.signInCustomerSoon")}
            className="cursor-not-allowed rounded-lg border border-border px-4 py-2.5 text-sm text-neutral-500/50"
          >
            {t("auth.signInCustomerSoon")}
          </span>
        </div>
      </div>
    </div>
  );
}
