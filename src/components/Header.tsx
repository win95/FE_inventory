// Header sau báo cáo lỗi header/dropdown (12/2026) — IA mới:
// Home + Products (mega 6 cột theo màu sản phẩm, mỗi cột: num · goal,
// tên, slogan, danh sách SOLUTIONS dạng link + link "View all" và ghi
// chú Network) + Solutions (mega nhóm THEO NGÀNH, 7 nhóm — quyết định
// 2026-12-03, commit a727158; mục 3.3 báo cáo mới yêu cầu nhóm theo sản
// phẩm đã REVERT ngày 2026-12-05 theo lệnh của tran) + Network ▾ |
// Resources ▾ | Who is ▾, thanh công cụ theo thứ tự
// Search | EN/VI | Your Account | AWING Platform. KHÔNG còn nút "Nhận
// dữ liệu" trên header desktop (CTA chỉ còn ở sticky mobile + in-page +
// drawer mobile).
//
// Tất cả mega/dropdown render LUÔN trong DOM, ẩn khi đóng (class hidden
// + aria-hidden) thay vì conditional render — để có trong HTML ban đầu.
// Behavior mở/đóng giữ nguyên: hover HOẶC bấm mở, đóng khi di chuột khỏi
// header, Escape, bấm ngoài, điều hướng bằng bàn phím.
//
// "Bài mới nhất" trong Resources mega (3.9) lấy từ Strapi server-side:
// layout [locale] fetch rồi truyền qua SiteChrome → prop
// latestResources; không có bài thì ẩn cả mục, không bịa nội dung.
"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthSession from "./AuthSession";
import { useLocale } from "./LocaleProvider";
import { withLocale, type DictKey } from "@/lib/i18n";
import { INDUSTRIES, PRODUCTS, PRODUCT_HEX, type Industry } from "@/lib/products";
import { Drawer } from "./ui";

/** Một bài mới nhất trong mega Resources: nhãn loại (key i18n), tiêu đề
 *  và href đã gắn locale (layout build sẵn từ Strapi). */
export interface LatestResourceLink {
  kind: DictKey;
  title: string;
  href: string;
}

function GlobeIcon() {
  return (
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
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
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
  );
}

function GridIcon() {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <rect x="14" y="14" width="6" height="6" rx="1" />
    </svg>
  );
}

interface MenuLink {
  label: string;
  href: string | null;
  /** Ghi chú khi mục bị disabled (mặc định dùng disabledTitle của menu). */
  title?: string;
}

export default function Header({
  onOpenSearch,
  onOpenLead,
  latestResources = [],
}: {
  onOpenSearch: () => void;
  onOpenLead: (source: string) => void;
  latestResources?: LatestResourceLink[];
}) {
  const { locale, setLocale, t } = useLocale();
  const pathname = usePathname();
  const homeHref = withLocale("/", locale);
  const isHome = pathname === homeHref || pathname === `${homeHref}/`;
  // Menu đang mở: null | "products" | "solutions" | "data" | "insights" | "company" | "platform".
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const toggleMenu = (id: string) => setOpenMenu((prev) => (prev === id ? null : id));

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        buttonRefs.current[openMenu]?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  // Giải pháp theo ngành — DERIVE TỪ DỮ LIỆU lúc runtime, không hardcode
  // danh sách: gom 26 solution theo solution.industries (1 solution có
  // mặt ở 2–3 nhóm là đúng thiết kế), nhóm xếp theo số lượng giảm dần.
  const allSolutions = PRODUCTS.flatMap((product) =>
    product.solutions.map((solution) => ({ product, solution })),
  );
  const solutionsByIndustry = [...INDUSTRIES]
    .map((industry: Industry) => ({
      industry,
      items: allSolutions.filter((row) => row.solution.industries.includes(industry)),
    }))
    .sort((a, b) => b.items.length - a.items.length);
  const industryHref = (industry: Industry) =>
    withLocale(`/solutions?industry=${encodeURIComponent(industry)}`, locale);
  const solutionHref = (productSlug: string, solutionSlug: string) =>
    withLocale(`/products/${productSlug}/${solutionSlug}`, locale);

  // Network: 3 view của trang /network thống nhất.
  const dataLinks: MenuLink[] = [
    { label: t("nav.dataOverview"), href: withLocale("/network", locale) },
    { label: t("nav.dataExplorer"), href: withLocale("/network?view=explorer", locale) },
    { label: t("nav.dataHeatmap"), href: withLocale("/network?view=heatmap", locale) },
  ];
  const insightsLinks: MenuLink[] = [
    { label: t("nav.resReports"), href: withLocale("/resources?type=report", locale) },
    { label: t("nav.resPapers"), href: withLocale("/resources?type=paper", locale) },
    { label: t("nav.resCaseStudies"), href: withLocale("/resources?type=case-study", locale) },
    { label: t("nav.resEvents"), href: withLocale("/resources/events", locale) },
    { label: t("nav.resNews"), href: withLocale("/resources/news", locale) },
  ];
  // Who is: 7 trang con dưới /about/ (báo cáo §3.10–3.12).
  const companyLinks: MenuLink[] = [
    { label: t("nav.compAbout"), href: withLocale("/about", locale) },
    { label: t("nav.compLeadership"), href: withLocale("/about/leadership", locale) },
    { label: t("nav.compPartners"), href: withLocale("/about/partners", locale) },
    { label: t("nav.compClients"), href: withLocale("/about/clients", locale) },
    { label: t("nav.compInvestors"), href: withLocale("/about/investors", locale) },
    { label: t("nav.compCareers"), href: withLocale("/about/careers", locale) },
    { label: t("nav.compContact"), href: withLocale("/about/contact", locale) },
  ];
  // AWING Platform: chưa có URL nền tảng thật — cả 4 mục DISABLED, chờ
  // chốt URL/SSO (BLOCKED, không bịa link). "Đăng nhập ACM/AAP" (SSO R4)
  // nằm đúng trong Platform ▾, không còn ở AuthSession.
  const platformLinks: MenuLink[] = [
    { label: t("nav.platformAdsManager"), href: null },
    { label: t("nav.platformAap"), href: null },
    { label: t("nav.platformOthers"), href: null },
    {
      label: t("nav.platformSignIn"),
      href: null,
      title: t("nav.signInSoon"),
    },
  ];

  // Điều hướng bằng phím mũi tên trong dropdown (theo ARIA menu pattern).
  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (event.key === "ArrowDown") next = items[index + 1] ?? items[0];
    else if (event.key === "ArrowUp") next = items[index - 1] ?? items[items.length - 1];
    else if (event.key === "Home") next = items[0];
    else if (event.key === "End") next = items[items.length - 1];
    else return;
    event.preventDefault();
    next?.focus();
  };

  const renderLinks = (links: MenuLink[], disabledTitle?: string) => (
    <ul role="menu" className="py-2" onKeyDown={onMenuKeyDown}>
      {links.map((link) => (
        <li key={link.label} role="none">
          {link.href ? (
            <Link
              role="menuitem"
              href={link.href}
              onClick={() => setOpenMenu(null)}
              className="block px-4 py-2 text-sm text-neutral-500 hover:bg-surface hover:text-ink"
            >
              {link.label}
            </Link>
          ) : (
            <span
              role="menuitem"
              aria-disabled="true"
              title={link.title ?? disabledTitle ?? t("nav.noDestination")}
              className="block cursor-not-allowed px-4 py-2 text-sm text-neutral-500/50"
            >
              {link.label}
            </span>
          )}
        </li>
      ))}
    </ul>
  );

  // openOnly: nút Products/Solutions vừa mở khi hover (onMouseEnter ở <li>)
  // vừa mở khi bấm — toggle sẽ đóng ngay menu mà hover vừa mở (chuột di
  // tới nút luôn hover trước khi click), nên nút này chỉ mở, không toggle.
  // Đóng bằng mouseleave header / Escape / bấm ngoài / bấm link.
  const menuButton = (id: string, label: string, openOnly = false) => (
    <button
      type="button"
      ref={(el) => {
        buttonRefs.current[id] = el;
      }}
      aria-expanded={openMenu === id}
      aria-haspopup="menu"
      onClick={() => (openOnly ? setOpenMenu(id) : toggleMenu(id))}
      className={`flex items-center gap-1.5 py-1 text-sm whitespace-nowrap transition-colors hover:text-ink ${
        openMenu === id ? "font-medium text-ink" : ""
      }`}
    >
      {label}
      <ChevronIcon open={openMenu === id} />
    </button>
  );

  // Panel dropdown LUÔN trong DOM, ẩn khi đóng (hidden + aria-hidden) —
  // giữ nguyên behavior mở/đóng, chỉ đổi cách ẩn/hiện (báo cáo §3.1).
  const dropdown = (id: string, label: string, links: MenuLink[]) => (
    <li className="relative">
      {menuButton(id, label)}
      <div
        hidden={openMenu !== id}
        aria-hidden={openMenu !== id}
        className={`absolute top-full left-0 z-50 mt-2 w-56 rounded-xl border border-border bg-white py-1 shadow-lg ${
          openMenu !== id ? "hidden" : ""
        }`}
      >
        {renderLinks(links)}
      </div>
    </li>
  );

  // Mục "Bài mới nhất" trong Resources mega — chỉ render khi có bài thật
  // từ Strapi (không có thì ẩn cả mục).
  const latestSection = (onNavigate: () => void) =>
    latestResources.length > 0 ? (
      <div className="border-t border-border px-4 py-3">
        <p className="text-xs font-bold tracking-wide text-neutral-500 uppercase">
          {t("nav.latestResources")}
        </p>
        <ul className="mt-2 space-y-2">
          {latestResources.map((item) => (
            <li key={`${item.kind}:${item.href}`}>
              <Link
                href={item.href}
                onClick={onNavigate}
                className="block text-sm text-neutral-500 hover:text-brand"
              >
                <span className="font-semibold text-ink">{t(item.kind)}: </span>
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  const openDrawerPlatform = () => {
    const details = document.getElementById("drawer-platform");
    if (details instanceof HTMLDetailsElement) {
      details.open = true;
      details.scrollIntoView({ block: "nearest" });
    }
  };

  const mobileGroup = (
    title: string,
    links: MenuLink[],
    opts?: { id?: string; defaultOpen?: boolean; extra?: ReactNode },
  ) => (
    <details
      id={opts?.id}
      className="border-b border-divider py-3"
      open={opts?.defaultOpen}
    >
      <summary className="cursor-pointer text-sm font-semibold text-ink">{title}</summary>
      <ul className="mt-2 space-y-1">
        {links.map((link) => (
          <li key={link.label}>
            {link.href ? (
              <Link
                href={link.href}
                onClick={() => setDrawerOpen(false)}
                className="block py-1.5 pl-2 text-sm text-neutral-500 hover:text-brand"
              >
                {link.label}
              </Link>
            ) : (
              <span
                title={link.title ?? t("nav.platformSoon")}
                className="block cursor-not-allowed py-1.5 pl-2 text-sm text-neutral-500/50"
              >
                {link.label}
              </span>
            )}
          </li>
        ))}
      </ul>
      {opts?.extra}
    </details>
  );

  // Nút chọn ngôn ngữ EN/VI: hiện rõ cả 2, highlight cái đang dùng
  // (báo cáo §1.5). Dùng ở cả header desktop và đầu drawer mobile.
  const languageSwitch = (className: string) => (
    <span
      role="group"
      aria-label={t("nav.switchLanguage")}
      className={`items-center gap-1 rounded border border-border px-1 py-1 text-sm ${className}`}
    >
      <GlobeIcon />
      {(["en", "vi"] as const).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={locale === code}
          onClick={() => setLocale(code)}
          className={`rounded px-1.5 py-0.5 transition-colors ${
            locale === code
              ? "bg-surface font-bold text-ink"
              : "text-neutral-500 hover:text-ink"
          }`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </span>
  );

  return (
    // navRef đặt trên <header> để mega menu (nằm ngoài thanh nav hẹp) vẫn
    // được tính là "bên trong" khi kiểm tra bấm ngoài — trước đây ref ở div
    // hẹp nên mọi cú bấm trong mega menu đều đóng menu trước khi link kịp
    // điều hướng.
    // Fragment bọc ngoài để <Drawer> nằm ngoài <header> (xem chú thích
    // trước <Drawer>).
    <>
    <header
      ref={navRef}
      onMouseLeave={() => setOpenMenu(null)}
      className="fixed top-0 right-0 left-0 z-50 border-b border-border"
      style={{ backgroundColor: "rgba(244, 244, 247, 0.95)", backdropFilter: "blur(16px)" }}
    >
      <div
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6"
      >
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={t("nav.menu")}
            className="rounded-lg p-2 text-neutral-500 hover:bg-surface hover:text-ink md:hidden"
          >
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link href={withLocale("/", locale)} className="flex shrink-0 items-center gap-1 whitespace-nowrap select-none">
            <span className="font-display text-xl font-black tracking-[0.12em] text-ink">A</span>
            <span className="font-display text-xl font-black tracking-[0.12em] text-brand">WING</span>
          </Link>
        </div>

        <nav aria-label={t("nav.main")} className="hidden items-center gap-7 text-sm text-neutral-500 md:flex">
          <ul className="flex items-center gap-5">
            <li>
              <Link
                href={homeHref}
                aria-current={isHome ? "page" : undefined}
                className={`py-1 text-sm whitespace-nowrap transition-colors hover:text-ink ${
                  isHome ? "font-medium text-ink" : ""
                }`}
              >
                {t("nav.home")}
              </Link>
            </li>
            <li className="relative" onMouseEnter={() => setOpenMenu("products")}>
              {menuButton("products", t("nav.products"), true)}
            </li>
            <li className="relative" onMouseEnter={() => setOpenMenu("solutions")}>
              {menuButton("solutions", t("nav.solutions"), true)}
            </li>
            {dropdown("data", t("nav.data"), dataLinks)}
            <li className="relative">
              {menuButton("insights", t("nav.insights"))}
              <div
                hidden={openMenu !== "insights"}
                aria-hidden={openMenu !== "insights"}
                className={`absolute top-full left-0 z-50 mt-2 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-white shadow-lg ${
                  openMenu !== "insights" ? "hidden" : ""
                }`}
              >
                {renderLinks(insightsLinks)}
                {latestSection(() => setOpenMenu(null))}
              </div>
            </li>
            {dropdown("company", t("nav.company"), companyLinks)}
          </ul>
        </nav>

        {/* Thanh công cụ theo đúng thứ tự wireframe (báo cáo §1.4):
            Search | EN/VI | Your Account | AWING Platform. Không còn nút
            "Nhận dữ liệu" trên header desktop (§1.1). */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t("nav.search")}
            title={t("nav.search")}
            className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-surface hover:text-ink"
          >
            <SearchIcon />
          </button>
          {languageSwitch("hidden sm:flex")}
          <div className="hidden sm:block">
            <AuthSession />
          </div>
          <div className="relative hidden sm:block">
            <button
              type="button"
              ref={(el) => {
                buttonRefs.current["platform"] = el;
              }}
              aria-expanded={openMenu === "platform"}
              aria-haspopup="menu"
              onClick={() => toggleMenu("platform")}
              className={`flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 text-sm transition-colors hover:text-ink ${
                openMenu === "platform" ? "font-medium text-ink" : "text-neutral-500"
              }`}
            >
              <GridIcon />
              {t("nav.platform")}
              <ChevronIcon open={openMenu === "platform"} />
            </button>
            <div
              hidden={openMenu !== "platform"}
              aria-hidden={openMenu !== "platform"}
              className={`absolute top-full right-0 z-50 mt-2 w-56 rounded-xl border border-border bg-white py-1 shadow-lg ${
                openMenu !== "platform" ? "hidden" : ""
              }`}
            >
              {renderLinks(platformLinks, t("nav.platformSoon"))}
            </div>
          </div>
        </div>
      </div>

      {/* Mega menu Products: 6 cột theo màu sản phẩm (template 07), mỗi
          cột list SOLUTIONS dạng link (báo cáo §3.2) thay cho features
          text. Luôn trong DOM, ẩn khi đóng (§3.1). */}
      <div
        hidden={openMenu !== "products"}
        aria-hidden={openMenu !== "products"}
        className={`absolute top-full right-0 left-0 border-b border-border bg-white shadow-lg ${
          openMenu !== "products" ? "hidden" : ""
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 xl:grid-cols-6">
            {PRODUCTS.map((product, index) => {
              const hex = PRODUCT_HEX[product.color];
              return (
                <div
                  key={product.slug}
                  className="border-t-4 pt-4"
                  style={{ borderColor: hex.base }}
                >
                  <p
                    className="text-xs font-bold tracking-wide"
                    style={{ color: hex.dark }}
                  >
                    {String(index + 1).padStart(2, "0")} · {product.goal}
                  </p>
                  <Link
                    href={withLocale(`/products/${product.slug}`, locale)}
                    onClick={() => setOpenMenu(null)}
                    className="mt-1 block text-sm font-bold text-ink hover:text-brand"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 text-xs leading-5 text-neutral-500">{product.slogan}</p>
                  <ul className="mt-3 space-y-1.5">
                    {product.solutions.map((solution) => (
                      <li key={solution.slug}>
                        <Link
                          href={solutionHref(product.slug, solution.slug)}
                          onClick={() => setOpenMenu(null)}
                          className="text-xs text-neutral-500 hover:text-brand"
                        >
                          {solution.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {/* 5.1 — Phân biệt sản phẩm 05 Network với trang dữ liệu
                      /network: cross-link trực tiếp trong cột Network. */}
                  {product.slug === "network" && (
                    <Link
                      href={withLocale("/network", locale)}
                      onClick={() => setOpenMenu(null)}
                      className="mt-3 block text-xs font-semibold text-brand hover:underline"
                    >
                      {t("nav.viewNetworkData")}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-border pt-4">
            <Link
              href={withLocale("/solutions", locale)}
              onClick={() => setOpenMenu(null)}
              className="text-sm font-bold text-brand hover:underline"
            >
              {t("nav.viewAllSolutions")}
            </Link>
            <p className="text-xs leading-5 text-neutral-500">
              {t("nav.networkNote")}{" "}
              <Link
                href={withLocale("/network", locale)}
                onClick={() => setOpenMenu(null)}
                className="font-semibold text-brand hover:underline"
              >
                {t("nav.data")}
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Mega menu Giải pháp: 7 nhóm theo ngành, derive từ PRODUCTS lúc
          runtime (xếp theo số lượng giảm dần); ô cuối là link xem tất cả.
          Nhóm dài nhất 17 link — list dùng leading-[18px] + space-y-0.5
          (li mặc định kế thừa line-height 24px của body sẽ đẩy panel lên
          833px, vượt viewport 720) + panel py-6: panel đo thực tế ~645px,
          đáy ~709px trong viewport 720, không cuộn trong panel.
          Luôn trong DOM, ẩn khi đóng. */}
      <div
        hidden={openMenu !== "solutions"}
        aria-hidden={openMenu !== "solutions"}
        className={`absolute top-full right-0 left-0 border-b border-border bg-white shadow-lg ${
          openMenu !== "solutions" ? "hidden" : ""
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 xl:grid-cols-4">
            {solutionsByIndustry.map((group) => (
              <div key={group.industry}>
                <Link
                  href={industryHref(group.industry)}
                  onClick={() => setOpenMenu(null)}
                  className="text-sm font-bold text-ink hover:text-brand"
                >
                  {group.industry} · {group.items.length}
                </Link>
                <ul className="mt-2 space-y-0.5 leading-[18px]">
                  {group.items.map(({ product, solution }) => (
                    <li key={`${product.slug}/${solution.slug}`}>
                      <Link
                        href={solutionHref(product.slug, solution.slug)}
                        onClick={() => setOpenMenu(null)}
                        className="text-xs text-neutral-500 hover:text-brand"
                      >
                        {solution.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <Link
              href={withLocale("/solutions", locale)}
              onClick={() => setOpenMenu(null)}
              className="flex items-start rounded-xl border border-border bg-surface px-5 py-4 text-sm font-bold text-brand hover:underline"
            >
              {t("sol.emptyFilterReset")}
            </Link>
          </div>
        </div>
      </div>

    </header>
      {/* Drawer nằm ngoài <header>: header có backdrop-filter: blur(16px)
          nên thành containing block của hậu duệ fixed — backdrop fixed
          inset-0 của Drawer sẽ co lại bằng chiều cao header (64px) thay vì
          viewport, khiến menu mobile chỉ hiện một dải 64px. */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={t("nav.menu")} side="left">
        <div className="grid gap-4">
          {/* 4 công cụ đầu drawer (mirror desktop, báo cáo §4.2):
              Search | EN/VI | Your Account | AWING Platform. */}
          <div className="grid gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenSearch();
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-neutral-500"
              >
                <SearchIcon />
                {t("nav.search")}
              </button>
              {languageSwitch("flex")}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <AuthSession />
              </div>
              <button
                type="button"
                onClick={openDrawerPlatform}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm text-neutral-500"
              >
                <GridIcon />
                {t("nav.platform")}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              onOpenLead("header-mobile");
            }}
            className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white"
          >
            {t("nav.getData")}
          </button>
          <div>
            <Link
              href={homeHref}
              onClick={() => setDrawerOpen(false)}
              aria-current={isHome ? "page" : undefined}
              className={`block border-b border-divider py-3 text-sm text-ink ${
                isHome ? "font-bold" : "font-semibold"
              }`}
            >
              {t("nav.home")}
            </Link>
            <details className="border-b border-divider py-3" open>
              <summary className="cursor-pointer text-sm font-semibold text-ink">
                {t("nav.products")}
              </summary>
              <div className="mt-3 space-y-4">
                {PRODUCTS.map((product) => {
                  const hex = PRODUCT_HEX[product.color];
                  return (
                    <div key={product.slug} className="border-l-2 pl-3" style={{ borderColor: hex.base }}>
                      <Link
                        href={withLocale(`/products/${product.slug}`, locale)}
                        onClick={() => setDrawerOpen(false)}
                        className="text-sm font-bold text-ink hover:text-brand"
                      >
                        {product.name}
                      </Link>
                      <ul className="mt-1 space-y-1">
                        {product.solutions.map((solution) => (
                          <li key={solution.slug}>
                            <Link
                              href={solutionHref(product.slug, solution.slug)}
                              onClick={() => setDrawerOpen(false)}
                              className="block py-0.5 text-xs text-neutral-500 hover:text-brand"
                            >
                              {solution.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                <Link
                  href={withLocale("/solutions", locale)}
                  onClick={() => setDrawerOpen(false)}
                  className="block text-sm font-bold text-brand hover:underline"
                >
                  {t("nav.viewAllSolutions")}
                </Link>
              </div>
            </details>
            <details className="border-b border-divider py-3">
              <summary className="cursor-pointer text-sm font-semibold text-ink">
                {t("nav.solutions")}
              </summary>
              <div className="mt-3 space-y-3">
                {solutionsByIndustry.map((group) => (
                  <details key={group.industry}>
                    <summary className="cursor-pointer text-sm font-bold text-ink hover:text-brand">
                      {group.industry} · {group.items.length}
                    </summary>
                    <ul className="mt-1 space-y-1">
                      {group.items.map(({ product, solution }) => (
                        <li key={`${product.slug}/${solution.slug}`}>
                          <Link
                            href={solutionHref(product.slug, solution.slug)}
                            onClick={() => setDrawerOpen(false)}
                            className="block py-0.5 pl-2 text-xs text-neutral-500 hover:text-brand"
                          >
                            {solution.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
                <Link
                  href={withLocale("/solutions", locale)}
                  onClick={() => setDrawerOpen(false)}
                  className="block text-sm font-bold text-brand hover:underline"
                >
                  {t("sol.emptyFilterReset")}
                </Link>
              </div>
            </details>
            {mobileGroup(t("nav.data"), dataLinks)}
            {mobileGroup(t("nav.insights"), insightsLinks, {
              extra: latestSection(() => setDrawerOpen(false)),
            })}
            {mobileGroup(t("nav.company"), companyLinks)}
            {mobileGroup(t("nav.platform"), platformLinks, { id: "drawer-platform" })}
          </div>
        </div>
      </Drawer>
    </>
  );
}
