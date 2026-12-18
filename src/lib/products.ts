// Danh mục 6 sản phẩm + 26 Solution (Docs §2 D-03, §4.1).
//
// Nguồn: bản build Figma mới (event-lint-76243320.figma.site, 23/11/2026) —
// tên, thứ tự và 26 solution lấy đúng từ mã build đó. Goal, slogan và
// features lấy đúng từ template 07-component-siteheader.html. Tên sản phẩm,
// goal và features GIỮ TIẾNG ANH ở cả 2 locale (theo đúng Figma: mode VI vẫn
// hiện tên sản phẩm bằng tiếng Anh).
//
// Đổi tên 2026-12-02 (tran Q4): "Sampling & Coupons" → "Product Trials & Sampling"
// industries/objectives: ĐỂ TRỐNG (khung trước, nội dung sau — tran 2026-12-02 22:06).
// (slug sampling-and-coupons → product-trials-and-sampling).
//
// Đây là dữ liệu điều hướng (IA) cho header/footer/tìm kiếm ở R1-2. Nội
// dung chi tiết (mô tả dài, block) sẽ lấy từ Strapi (Product/Solution) ở
// R1-3; khi đó file này chỉ còn giữ thứ tự + màu, hoặc bỏ hẳn.

import type { ProductColor } from "./product-theme";
export type { ProductColor };

/** Màu chính / tối / nhạt của từng sản phẩm (Docs §7.2). */
export const PRODUCT_HEX: Record<
  ProductColor,
  { base: string; dark: string; light: string }
> = {
  location: { base: "#e31e24", dark: "#b4141a", light: "#fde8e9" },
  retail: { base: "#f36c02", dark: "#b84f00", light: "#fff0e2" },
  measurement: { base: "#f5c400", dark: "#8a6d00", light: "#fff8d6" },
  insight: { base: "#10ad5e", dark: "#0a7a42", light: "#e1f7ec" },
  network: { base: "#0f57ee", dark: "#0a3ca8", light: "#e4ecfe" },
  adsmanager: { base: "#703fbc", dark: "#4f2a8a", light: "#efe8fa" },
};

/** Ngành áp dụng (filter Industry của template 02 — giá trị lấy đúng từ template). */
export const INDUSTRIES = [
  "Real estate",
  "Automotive",
  "FMCG",
  "Electronics",
  "Retail",
  "Travel",
  "Banking & finance",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

/** Mục tiêu chiến dịch (filter Objective của template 02 — giá trị lấy đúng từ template). */
export const OBJECTIVES = [
  "Awareness",
  "Consideration",
  "Trial and sampling",
  "Lead generation",
  "Store traffic",
  "Proof of impact",
] as const;
export type Objective = (typeof OBJECTIVES)[number];

export interface SolutionInfo {
  slug: string;
  name: string;
  /** Ngành áp dụng — CHƯA CHỐT (nội dung, làm sau; để trống chờ BA duyệt — tran 2026-12-02 22:06, khung trước nội dung sau). */
  industries: Industry[];
  /** Mục tiêu chiến dịch — CHƯA CHỐT (nội dung, làm sau; để trống chờ BA duyệt — tran 2026-12-02 22:06, khung trước nội dung sau). */
  objectives: Objective[];
}

export interface ProductInfo {
  slug: string;
  name: string;
  slogan: string;
  /** Mục tiêu (goal) theo template 07 — GIỮ TIẾNG ANH ở cả 2 locale. */
  goal: string;
  /** Tính năng hiển thị trong mega menu (text thường, không phải link). */
  features: string[];
  color: ProductColor;
  solutions: SolutionInfo[];
}

export const PRODUCTS: ProductInfo[] = [
  {
    slug: "location-based-channel",
    name: "Location-Based Channel",
    slogan: "Real-world reach. Relevant context. Meaningful engagement.",
    goal: "AWARENESS",
    features: ["Venue Targeting", "Contextual Moments", "Interactive Ad Experiences", "Premium Venues"],
    color: "location",
    solutions: [
      { slug: "interactive-ad-experiences", name: "Interactive Ad Experiences", industries: ["FMCG", "Electronics", "Automotive"], objectives: [] },
      { slug: "geo-targeted-campaigns", name: "Geo-Targeted Campaigns", industries: ["Automotive", "Retail", "Real estate"], objectives: [] },
      { slug: "place-based-audiences", name: "Place-Based Audiences", industries: ["FMCG", "Automotive", "Banking & finance"], objectives: [] },
      { slug: "wifi-splash-engagement", name: "Wi-Fi Splash Engagement", industries: ["Retail", "Travel", "Real estate"], objectives: [] },
      { slug: "always-on-reach", name: "Always-On Reach", industries: ["FMCG", "Electronics"], objectives: [] },
    ],
  },
  {
    slug: "retail-media-activation",
    name: "Retail Media & Activation",
    slogan: "Turn shopper moments into action.",
    goal: "SHOPPER & TRADE",
    features: ["In-store Media", "Product Trials & Sampling", "Voucher & Promotion", "Commerce Integration"],
    color: "retail",
    solutions: [
      { slug: "in-store-wifi-media", name: "In-Store Wi-Fi Media", industries: ["Retail", "FMCG", "Electronics"], objectives: [] },
      { slug: "shopper-activation", name: "Shopper Activation", industries: ["FMCG", "Retail", "Electronics"], objectives: [] },
      { slug: "mall-digital-promotions", name: "Mall Digital Promotions", industries: ["Retail", "FMCG", "Electronics"], objectives: [] },
      { slug: "product-trials-and-sampling", name: "Product Trials & Sampling", industries: ["FMCG", "Electronics", "Automotive"], objectives: [] },
      { slug: "retail-partner-network", name: "Retail Partner Network", industries: ["Retail", "FMCG"], objectives: [] },
    ],
  },
  {
    slug: "measurement",
    name: "Measurement",
    slogan: "Measure beyond media delivery.",
    goal: "EFFECTIVENESS & ROI",
    features: ["Measured Visits", "Brand Lift Studies", "Conversion & Redemption", "Sales Impact Analysis"],
    color: "measurement",
    solutions: [
      { slug: "footfall-attribution", name: "Footfall Attribution", industries: ["Retail", "Automotive", "Real estate"], objectives: [] },
      { slug: "brand-lift", name: "Brand Lift", industries: ["FMCG", "Automotive", "Banking & finance"], objectives: [] },
      { slug: "campaign-reporting", name: "Campaign Reporting", industries: ["FMCG", "Retail"], objectives: [] },
      { slug: "offline-conversion", name: "Offline Conversion", industries: ["Retail", "Automotive", "Real estate"], objectives: [] },
    ],
  },
  {
    slug: "insights",
    name: "Insights",
    slogan: "Understand the consumer in context.",
    goal: "STRATEGY & INSIGHTS",
    features: ["Consumer Research", "Location Intelligence", "Audience & Behavior", "Market Opportunity"],
    color: "insight",
    solutions: [
      { slug: "audience-insights", name: "Audience Insights", industries: ["FMCG", "Banking & finance", "Automotive"], objectives: [] },
      { slug: "location-trends", name: "Location Trends", industries: ["Real estate", "Travel", "Retail"], objectives: [] },
      { slug: "category-benchmarks", name: "Category Benchmarks", industries: ["FMCG", "Electronics", "Automotive"], objectives: [] },
      { slug: "custom-research", name: "Custom Research", industries: ["Banking & finance", "Real estate", "Automotive"], objectives: [] },
    ],
  },
  {
    slug: "network",
    name: "Network",
    slogan: "Powering real-world advertising opportunities at scale.",
    goal: "INFRASTRUCTURE",
    features: ["Locations", "Venues", "Connectivity", "Partner Network", "Media Supply"],
    color: "network",
    solutions: [
      { slug: "partner-network", name: "Partner Network", industries: ["Retail", "Travel", "Real estate"], objectives: [] },
      { slug: "wifi-monetization", name: "Wi-Fi Monetization", industries: ["Retail", "Travel", "Real estate"], objectives: [] },
      { slug: "venue-onboarding", name: "Venue Onboarding", industries: ["Retail", "Travel", "Real estate"], objectives: [] },
      { slug: "network-health", name: "Network Health", industries: ["Retail", "Travel", "Real estate"], objectives: [] },
    ],
  },
  {
    slug: "ads-manager",
    name: "Ads Manager",
    slogan: "Plan, manage and optimize location-based campaigns at scale.",
    goal: "CAMPAIGN PLATFORM",
    features: ["Inventory Discovery", "Planning & Forecasting", "Campaign Operations", "Reporting & Optimization", "API & Integrations"],
    color: "adsmanager",
    solutions: [
      { slug: "campaign-builder", name: "Campaign Builder", industries: ["FMCG", "Retail"], objectives: [] },
      { slug: "audience-geo-targeting", name: "Audience & Geo Targeting", industries: ["Automotive", "Retail", "FMCG"], objectives: [] },
      { slug: "budget-and-bidding", name: "Budget & Bidding", industries: ["FMCG", "Automotive"], objectives: [] },
      { slug: "live-reporting", name: "Live Reporting", industries: ["FMCG", "Retail"], objectives: [] },
    ],
  },
];

/** Gợi ý tìm kiếm mặc định (theo Figma mới). */
export const SEARCH_PRESETS = ["retail", "heatmap", "careers"];
