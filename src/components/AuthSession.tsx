// Trạng thái phiên đăng nhập ở header (FE 67-68, R2-3).
//
// Phiên đọc từ cookie httpOnly qua route handler /api/auth/session (xem
// lib/auth.ts) — trình duyệt không giữ JWT nữa, luồng Google SSO cũ
// (localStorage + ?auth_token= lưu thẳng) đã bỏ. Token OIDC sau callback
// Keycloak (?auth_token=) vẫn được đón ở đây nhưng đổi lấy cookie qua
// /api/auth/oidc (route handler xác thực với BE trước khi đặt cookie),
// rồi dọn khỏi URL để không lộ trong lịch sử / link chia sẻ.
// Chưa đăng nhập thì hiện "Your Account ▾" gom Login + Create account
// (báo cáo header §1.2–1.3 → /account/login, /account/create). Đăng nhập
// ACM/AAP (SSO R4) KHÔNG ở đây nữa — nằm trong Platform ▾ (báo cáo §2.4).
// State khởi đầu là null (coi như chưa đăng nhập) để SignInMenu — cùng
// 2 link — render ngay ở server, có trong HTML ban đầu (§1.3); effect
// sau hydrate đọc phiên thật và đổi sang view đã đăng nhập nếu có. Không
// dùng useSearchParams (nó bắt component bail out khỏi prerender, link
// sẽ chỉ xuất hiện sau hydrate); ?auth_token= đọc từ window.location
// trong effect. Không bọc Suspense (xem cuối file).
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  const { locale, t } = useLocale();
  // null = chưa đăng nhập (render SignInMenu ngay ở server — xem chú thích
  // đầu file); undefined = đang tải phiên (chỉ dùng sau khi đã mount, khi
  // session đổi mà chưa đọc xong — không render ở server).
  const [user, setUser] = useState<SessionUser | null | undefined>(null);

  useEffect(() => {
    // setState chỉ nằm trong callback bất đồng bộ (.then), không chạy
    // đồng bộ trong effect (lint react-hooks/set-state-in-effect).
    let cancelled = false;
    const incoming = new URLSearchParams(window.location.search).get("auth_token");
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
  }, [router]);

  if (user === undefined) {
    return (
      <span className="rounded-lg border border-outline px-3 py-1.5 text-sm font-medium text-neutral-500/50">
        {t("nav.yourAccount")}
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
        className="flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 text-sm whitespace-nowrap text-neutral-500 transition-colors hover:text-ink"
      >
        {t("nav.yourAccount")}
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {/* Panel luôn trong DOM, ẩn khi đóng (như mega/dropdown header). */}
      <div
        hidden={!open}
        aria-hidden={!open}
        className={`absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-border bg-white py-1 shadow-lg ${
          !open ? "hidden" : ""
        }`}
      >
        <Link
          href={withLocale("/account/login", locale)}
          onClick={() => setOpen(false)}
          className="block px-4 py-2.5 text-sm text-neutral-500 hover:bg-surface hover:text-ink"
        >
          {t("nav.signIn")}
        </Link>
        <Link
          href={withLocale("/account/create", locale)}
          onClick={() => setOpen(false)}
          className="block px-4 py-2.5 text-sm text-neutral-500 hover:bg-surface hover:text-ink"
        >
          {t("nav.createAccount")}
        </Link>
      </div>
    </div>
  );
}

// Không bọc Suspense: AuthSessionInner không còn dùng dynamic API
// (useSearchParams đã bỏ — xem chú thích đầu file) nên render inline
// trong <header> ở HTML ban đầu, link /account/login + /account/create
// nằm đúng trong markup header (báo cáo §1.3).
export default function AuthSession() {
  return <AuthSessionInner />;
}
