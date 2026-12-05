// Form kích hoạt tài khoản từ link email (FE 68, R2-3).
//
// Trang đọc ?token= → GET /v1/auth/activate kiểm tra: hợp lệ thì hiện
// email + form đặt mật khẩu mới; 404 token lạ, 410 USED (đã dùng),
// 410 EXPIRED (hết hạn 7 ngày) — mỗi mã một thông báo + form gửi lại
// email kích hoạt (cần nhập email, vì lỗi 410 không trả email).
// POST /v1/auth/activate xong thì đăng nhập ngay bằng mật khẩu mới rồi
// về /account (đăng nhập lỗi thì về /signin).
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ApiError,
  activateAccount,
  checkActivationToken,
  resendActivation,
} from "@/lib/api";
import { loginAccount } from "@/lib/auth";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";
import { Input } from "./ui";

type CheckState =
  | { kind: "checking" }
  | { kind: "ready"; email: string }
  | { kind: "error"; code: string | undefined; status: number };

export default function ActivateForm({ token }: { token: string }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [check, setCheck] = useState<CheckState>({ kind: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resendSent, setResendSent] = useState(false);
  const [resendError, setResendError] = useState("");

  useEffect(() => {
    // setState chỉ nằm trong callback bất đồng bộ (then/catch), không chạy
    // đồng bộ trong effect (lint react-hooks/set-state-in-effect).
    checkActivationToken(token, locale)
      .then((res) => setCheck({ kind: "ready", email: res.email }))
      .catch((err: unknown) => {
        if (err instanceof ApiError) {
          setCheck({ kind: "error", code: err.code, status: err.status });
        } else {
          setCheck({ kind: "error", code: undefined, status: 0 });
        }
      });
  }, [token, locale]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (check.kind !== "ready") return;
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
      await activateAccount(token, password, locale);
      await loginAccount(check.email, password);
      router.push(withLocale("/account", locale));
      router.refresh();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === "INVALID_CREDENTIALS") {
        // Kích hoạt xong nhưng đăng nhập lại lỗi — về /signin nhập tay.
        router.push(withLocale("/account/login", locale));
        return;
      }
      setError(
        err instanceof ApiError ? err.message : t("common.sendFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const submitResend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resendEmail.trim()) return;
    setResendError("");
    setBusy(true);
    try {
      await resendActivation(resendEmail.trim(), locale);
      setResendSent(true);
    } catch (err: unknown) {
      setResendError(
        err instanceof ApiError ? err.message : t("common.sendFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  if (check.kind === "checking") {
    return <p className="mt-6 text-sm text-neutral-500">{t("common.sending")}</p>;
  }

  if (check.kind === "error") {
    const message =
      check.status === 404
        ? t("auth.activateNotFound")
        : check.code === "ACTIVATION_LINK_USED"
          ? t("auth.activateUsed")
          : check.code === "ACTIVATION_LINK_EXPIRED"
            ? t("auth.activateExpired")
            : t("common.sendFailed");
    const showResend = check.status === 410;
    return (
      <div className="mt-6 grid gap-4">
        <p role="alert" className="rounded-lg border border-border bg-white p-4 text-sm text-ink">
          {message}
        </p>
        {showResend &&
          (resendSent ? (
            <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              {t("auth.resendSent")}
            </p>
          ) : (
            <form onSubmit={submitResend} className="grid gap-4">
              <Input
                id="resend-email"
                label={t("auth.email")}
                type="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                required
                autoComplete="email"
              />
              {resendError && (
                <p role="alert" className="text-sm text-brand">
                  {resendError}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="h-11 w-fit rounded-lg bg-brand px-6 font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-muted/40"
              >
                {busy ? t("common.sending") : t("auth.resendActivation")}
              </button>
            </form>
          ))}
        <Link
          href={withLocale("/account/login", locale)}
          className="text-sm text-neutral-500 underline hover:text-ink"
        >
          {t("auth.signInButton")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <p className="text-sm text-neutral-500">
        {t("auth.activateSubtitle", { email: check.email })}
      </p>
      <Input
        id="activate-password"
        label={t("auth.newPassword")}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        autoComplete="new-password"
      />
      <Input
        id="activate-confirm"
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
        {busy ? t("common.sending") : t("auth.activateButton")}
      </button>
    </form>
  );
}
