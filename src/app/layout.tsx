import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { GTM_ID } from "@/lib/tracking";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

// Metadata mặc định (tiếng Anh, theo định vị mới). Metadata theo locale
// nằm ở [locale]/layout.tsx (generateMetadata); trang nào cũng có
// canonical/hreflang riêng ở FE 6.
export const metadata: Metadata = {
  title: "AWING — Connecting Brands with Real-World Consumer Moments",
  description:
    "AWING connects brands with real-world consumer moments across Vietnam — location-based channel, retail media, measurement, insights, network and ads manager.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${jakarta.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-page text-ink">
        {children}
        {/* GTM (FE 12) — chỉ load khi đã cấu hình NEXT_PUBLIC_GTM_ID. */}
        {GTM_ID ? (
          <>
            <Script id="gtm-init" strategy="afterInteractive">
              {"window.dataLayer = window.dataLayer || [];"}
            </Script>
            <Script
              id="gtm-loader"
              strategy="afterInteractive"
              src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
            />
          </>
        ) : null}
      </body>
    </html>
  );
}
