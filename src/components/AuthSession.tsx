// Trạng thái phiên đăng nhập ở header (FE 67-68, R2-3).
//
// Phiên đọc từ cookie httpOnly qua route handler /api/auth/session (xem
// lib/auth.ts) — trình duyệt không giữ JWT nữa, luồng Google SSO cũ
// (localStorage + ?auth_token= lưu thẳng) đã bỏ. Token OIDC sau callback
// Keycloak (?auth_token=) vẫn được đón ở đây nhưng đổi lấy cookie qua
// /api/auth/oidc (route handler xác thực với BE trước khi đặt cookie),
// rồi dọn khỏi URL để không lộ trong lịch sử / link chia sẻ.
// Chưa đăng nhập thì hiện nút Đăng nhập + dropdown 2 lựa chọn (FE 16,
// Docs §4.1): khách hàng AWING qua ACM/AAP (chưa có — SSO ở R4, hiện mờ)
// và tài khoản website → /signin. Dùng useSearchParams nên phải nằm
// trong Suspense.
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AUTH_CHANGE_EVENT,
  exchangeOidcToken,
  getSession,
  logoutAccount,
  type SessionUser,
} from "@/lib/auth";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";

function AuthSessionInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    // setState chỉ nằm trong callback bất đồng bộ (.then), không chạy
    // đồng bộ trong effect (lint react-hooks/set-state-in-effect).
    let cancelled = false;
    const incoming = searchParams.get("auth_token");
    const afterExchange = incoming
      ? exchangeOidcToken(incoming).then(() => {
          const url = new URL(window.location.href);
          url.searchParams.delete("auth_token");
          router.replace(url.pathname + url.search, { scroll: false });
        })
      : Promise.resolve();
    afterExchange
      .then(() => getSession())
      .then((session) => {
        if (!cancelled) setUser(session);
      });
    const onChange = () => {
      getSession().then((session) => {
        if (!cancelled) setUser(session);
      });
    };
    window.addEventListener(AUTH_CHANGE_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGE_EVENT, onChange);
    };
  }, [searchParams, router]);

  if (user === undefined) {
    return (
      <span className="rounded-lg border border-outline px-3 py-1.5 text-sm font-medium text-neutral-500/50">
        {t("nav.signIn")}
      </span>
    );
  }

  if (user) {
    const initial = (user.name ?? user.email).charAt(0).toUpperCase();
    return (
      <span className="flex items-center gap-2">
        <Link
          href={withLocale("/account", locale)}
          className="flex items-center gap-2 rounded-lg border border-outline bg-white px-2 py-1 text-sm"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-tile text-xs font-bold text-brand">
            {initial}
          </span>
          <span className="max-w-36 truncate font-medium text-ink">
            {user.name ?? user.email}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => {
            logoutAccount().then(() => {
              setUser(null);
              router.refresh();
            });
          }}
          className="rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-500 hover:text-brand"
        >
          {t("auth.signOut")}
        </button>
      </span>
    );
  }

  return <SignInMenu />;
}

function SignInMenu() {
  const { locale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="rounded border border-border px-2.5 py-1.5 text-sm text-neutral-500 transition-colors hover:text-ink"
      >
        {t("nav.signIn")}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-border bg-white py-1 shadow-lg">
          <span
            title={t("nav.signInSoon")}
            className="block cursor-not-allowed px-4 py-2.5 text-sm text-neutral-500/50"
          >
            {t("nav.signInCustomer")}
          </span>
          <Link
            href={withLocale("/signin", locale)}
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm text-neutral-500 hover:bg-surface hover:text-ink"
          >
            {t("nav.signInWebsite")}
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AuthSession() {
  const { t } = useLocale();
  return (
    <Suspense
      fallback={
        <span className="rounded-lg border border-outline px-3 py-1.5 text-sm font-medium text-neutral-500/50">
          {t("nav.signIn")}
        </span>
      }
    >
      <AuthSessionInner />
    </Suspense>
  );
}
