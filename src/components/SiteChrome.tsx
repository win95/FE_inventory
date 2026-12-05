// Khung site R1-2 (FE 15-17): gom Header + lớp phủ tìm kiếm + dialog lead
// + CTA dưới mobile vào một client component để chia sẻ trạng thái mở/đóng
// (dialog lead mở được từ header, CTA mobile và các khối trên trang).
// Layout [locale] render SiteChrome thay cho Header trực tiếp.
"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Header, { type LatestResourceLink } from "./Header";
import LeadDialog from "./LeadDialog";
import { LeadProvider } from "./LeadContext";
import MobileBottomBar from "./MobileBottomBar";
import SearchOverlay from "./SearchOverlay";
import { useLocale } from "./LocaleProvider";
import { withLocale } from "@/lib/i18n";

// Trang nhúng /network/embed (FE 57) không có chrome: Header + thanh mobile
// ẩn trên đường dẫn đó. usePathname() là hook runtime — phải nằm trong
// Suspense (như Footer ở layout), nếu không trang động (/products/[slug])
// không prerender được. Chỉ bọc chrome trong Suspense, children (nội
// dung trang) ở ngoài để không mất prerender.
function isEmbedPath(pathname: string | null, locale: string): boolean {
  return pathname === withLocale("/network/embed", locale as "vi" | "en");
}

function SiteHeader({
  onOpenSearch,
  onOpenLead,
  latestResources,
}: {
  onOpenSearch: () => void;
  onOpenLead: (source: string) => void;
  latestResources?: LatestResourceLink[];
}) {
  const { locale } = useLocale();
  const pathname = usePathname();
  if (isEmbedPath(pathname, locale)) return null;
  return <Header onOpenSearch={onOpenSearch} onOpenLead={onOpenLead} latestResources={latestResources} />;
}

function SiteMobileBar({ onOpenLead }: { onOpenLead: (source: string) => void }) {
  const { locale } = useLocale();
  const pathname = usePathname();
  if (isEmbedPath(pathname, locale)) return null;
  return <MobileBottomBar onOpenLead={onOpenLead} />;
}

export default function SiteChrome({
  children,
  latestResources = [],
}: {
  children: React.ReactNode;
  latestResources?: LatestResourceLink[];
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadSource, setLeadSource] = useState("header");

  // FE 45: phím tắt mở tìm kiếm — Ctrl+K (hoặc Cmd+K) mọi lúc, "/" khi
  // không đang gõ trong ô nhập.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (event.key === "/") {
        const el = event.target as HTMLElement | null;
        if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const openLead = (source: string) => {
    setLeadSource(source);
    setLeadOpen(true);
  };

  return (
    <LeadProvider value={openLead}>
      <Suspense fallback={null}>
        <SiteHeader onOpenSearch={() => setSearchOpen(true)} onOpenLead={openLead} latestResources={latestResources} />
      </Suspense>
      <div>{children}</div>
      <Suspense fallback={null}>
        <SiteMobileBar onOpenLead={openLead} />
      </Suspense>
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <LeadDialog open={leadOpen} source={leadSource} onClose={() => setLeadOpen(false)} />
    </LeadProvider>
  );
}
