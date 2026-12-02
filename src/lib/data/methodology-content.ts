// Nội dung tĩnh cho view Methodology của trang /data thống nhất (Radar) —
// lấy từ khung dữ liệu Data API (§1 chỉ số, §2 chiều, §5 ma trận mở khóa,
// §6 quy tắc, §7 cache/cập nhật). Dùng khi CMS chưa có bài Methodology
// (đã kiểm tra seed Strapi 2026-12-01: không có bài nào slug
// "methodology"); view methodology thử đọc CMS trước
// (fetchArticleBySlug "methodology"), có bài thì dùng bài CMS, chưa có
// thì dùng nội dung này. Khi CMS có bài, xóa module này.

import type { Locale } from "../i18n";

export interface MethodologySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: { columns: string[]; rows: string[][] };
}

export interface MethodologyContent {
  intro: string;
  sections: MethodologySection[];
  sourceNote: string;
}

const vi: MethodologyContent = {
  intro:
    "Số liệu tổng hợp từ hệ thống AWING, cập nhật hằng ngày lúc 07:00 (UTC+7). Nhóm dưới ngưỡng hiển thị được gộp vào “Khác”. Không bao gồm dữ liệu cá nhân.",
  sections: [
    {
      heading: "Nguồn dữ liệu",
      paragraphs: [
        "Số liệu đo lường mạng lưới AWING: lượt kết nối Wi-Fi tại các địa điểm trong mạng lưới, số địa điểm đang hoạt động, số đối tác và độ phủ theo tỉnh. Dữ liệu thô từ hệ thống AWING được tổng hợp hằng ngày qua ETL (từ kho dữ liệu) thành bảng tổng hợp theo ngày × tỉnh × loại địa điểm.",
        "ETL chạy hằng ngày và xong trước 07:00 (UTC+7). Mọi số liệu trên trang Data đều ghi “Cập nhật lúc…” theo thời điểm ETL hoàn thành; AWING không dùng chữ “Realtime” cho số liệu này.",
      ],
    },
    {
      heading: "Chỉ số",
      paragraphs: ["Các chỉ số công bố trên trang Data:"],
      table: {
        columns: ["Mã", "Chỉ số", "Định nghĩa", "Ai được xem"],
        rows: [
          ["M1", "connections — Lượt tiếp cận", "Số lần người dùng kết nối Wi-Fi tại địa điểm trong kỳ", "Khách"],
          ["M2", "venues — Địa điểm", "Địa điểm có thiết bị đang phát sóng trong 7 ngày gần nhất", "Khách"],
          ["M3", "partners — Đối tác", "Chuỗi thương hiệu + đơn vị hạ tầng đang vận hành (đã làm tròn)", "Khách"],
          ["M4", "provinces_covered — Độ phủ", "Số tỉnh/thành có ít nhất một địa điểm hoạt động", "Khách"],
          ["M5", "views — Lượt xem quảng cáo", "Lượt xem quảng cáo theo định dạng / địa điểm", "Lead"],
          ["M6", "connections_per_venue", "M1 / M2 trong kỳ (chỉ số dẫn xuất)", "Lead"],
          ["M7", "growth_pct — Tăng trưởng", "Tăng/giảm % so với kỳ trước liền kề cùng độ dài", "Khách (tổng), Lead (chi tiết)"],
          ["M8", "share_pct — Tỉ trọng", "% lượt kết nối của một tỉnh / loại địa điểm trên toàn quốc", "Khách (theo tỉnh), Lead (theo loại địa điểm)"],
        ],
      },
    },
    {
      heading: "Chiều dữ liệu",
      paragraphs: [
        "Mọi số liệu đều có thể xem theo thời gian (ngày; khoảng 7 / 30 / 90 / 365 ngày — Khách xem 30 ngày gần nhất, Lead 90 ngày, Tài khoản 365 ngày), theo địa lý (toàn quốc, 3 miền Bắc / Trung / Nam, 34 tỉnh/thành sau sáp nhập), theo loại địa điểm (6 loại trong dữ liệu hiện tại: cà phê, bán lẻ, trung tâm thương mại, sân bay, văn phòng, trường đại học) và theo ô lục giác H3 (cấp 7 cho Lead, cấp 8 cho Lead có khu vực đã chọn hoặc Tài khoản kèm phạm vi khu vực).",
        "Chiều ngành và định dạng quảng cáo hiện chưa có dữ liệu từ kho dữ liệu (ETL mô phỏng R2 chưa cấp chiều này) — khi chọn các chiều này, API trả danh sách rỗng kèm ghi chú “Chưa có dữ liệu”, không tự chế số.",
      ],
    },
    {
      heading: "Ngưỡng gộp",
      paragraphs: [
        "Ô nào có ít hơn 5 địa điểm HOẶC ít hơn 1.000 lượt kết nối thì được gộp vào nhóm “Khác” để tránh suy ra số liệu của một địa điểm riêng lẻ. Nhóm “Khác” luôn hiển thị kèm số địa điểm đã gộp.",
      ],
    },
    {
      heading: "Ai được xem gì",
      paragraphs: [
        "Phân quyền do API thực thi từ token ở phía server — giao diện chỉ ẩn/hiện, không phải ranh giới bảo mật. Khách (chưa đăng nhập) xem snapshot toàn quốc, xu hướng 30 ngày, heatmap theo tỉnh và breakdown theo tỉnh/miền. Lead xem thêm xu hướng 90 ngày, breakdown theo loại địa điểm và ô H3 cấp 7. Tài khoản xem 365 ngày và đầy đủ các chiều đã mở.",
      ],
    },
    {
      heading: "Không bao giờ công khai",
      paragraphs: ["AWING không công bố:"],
      bullets: [
        "Doanh thu, tên khách kèm doanh thu, số media plan.",
        "Tọa độ chính xác từng điểm, tên chuỗi chưa đồng ý công bố.",
        "Thông tin cá nhân (PII) của người dùng Wi-Fi.",
      ],
    },
    {
      heading: "Cache và giới hạn",
      paragraphs: [
        "Dữ liệu Khách được cache 24 giờ, Lead/Tài khoản 1 giờ; cache được xóa sau mỗi lần ETL. Giới hạn 60 request/phút cho Khách (theo IP). Xuất file qua email có hạn mức theo tầng (Lead 3/ngày, Tài khoản 5/ngày) — xem trang Tài khoản khi có.",
      ],
    },
  ],
  sourceNote:
    "Nội dung theo khung dữ liệu Data API (§1, §2, §5, §6, §7). Trang này sẽ đọc từ CMS khi có bài Methodology được đăng.",
};

const en: MethodologyContent = {
  intro:
    "Figures aggregated from the AWING system, updated daily at 07:00 (UTC+7). Groups below the display threshold are merged into “Other”. No personal data is included.",
  sections: [
    {
      heading: "Data sources",
      paragraphs: [
        "AWING network measurement: Wi-Fi connections at network venues, active venues, partners and coverage by province. Raw data from the AWING system is aggregated daily by ETL (from the data warehouse) into summary tables by day × province × venue type.",
        "ETL runs daily and finishes before 07:00 (UTC+7). Every figure on the Data pages is stamped “Updated …” with the time ETL finished; AWING does not use the word “Realtime” for these figures.",
      ],
    },
    {
      heading: "Metrics",
      paragraphs: ["The metrics published on the Data pages:"],
      table: {
        columns: ["Code", "Metric", "Definition", "Who can view"],
        rows: [
          ["M1", "connections — Reach", "Wi-Fi connections at venues in the period", "Guest"],
          ["M2", "venues — Venues", "Venues with a device broadcasting in the last 7 days", "Guest"],
          ["M3", "partners — Partners", "Brand chains + infrastructure operators in operation (rounded)", "Guest"],
          ["M4", "provinces_covered — Coverage", "Provinces/cities with at least one active venue", "Guest"],
          ["M5", "views — Ad views", "Ad views by format / venue", "Lead"],
          ["M6", "connections_per_venue", "M1 / M2 in the period (derived metric)", "Lead"],
          ["M7", "growth_pct — Growth", "Change % vs the immediately preceding period of the same length", "Guest (total), Lead (detail)"],
          ["M8", "share_pct — Share", "% of connections of one province / venue type nationwide", "Guest (by province), Lead (by venue type)"],
        ],
      },
    },
    {
      heading: "Dimensions",
      paragraphs: [
        "Every figure can be viewed by time (daily; 7 / 30 / 90 / 365-day windows — Guests see the last 30 days, Leads 90 days, Accounts 365 days), by geography (nationwide, the three regions North / Central / South, 34 provinces/cities after the merger), by venue type (6 types in the current data: coffee, retail, malls, airports, offices, universities) and by H3 hexagon cells (level 7 for Leads, level 8 for Leads with a chosen region or Accounts with a region scope).",
        "The industry and ad-format dimensions have no data from the warehouse yet (the R2 simulated ETL does not provide these dimensions) — selecting them returns an empty list with a “No data yet” note; no figures are invented.",
      ],
    },
    {
      heading: "Grouping threshold",
      paragraphs: [
        "Any cell with fewer than 5 venues OR fewer than 1,000 connections is merged into the “Other” group, so figures for a single venue cannot be inferred. The “Other” group always shows how many venues were merged.",
      ],
    },
    {
      heading: "Who can view what",
      paragraphs: [
        "Access is enforced by the API from the token on the server — the interface only hides or shows, it is not the security boundary. Guests (not signed in) see the nationwide snapshot, the 30-day trend, the province heatmap and breakdowns by province/region. Leads additionally see the 90-day trend, venue-type breakdowns and H3 level-7 cells. Accounts see 365 days and all open dimensions.",
      ],
    },
    {
      heading: "Never published",
      paragraphs: ["AWING never publishes:"],
      bullets: [
        "Revenue, client names with revenue, media plan counts.",
        "Exact coordinates of individual venues, chain names not approved for publication.",
        "Personal information (PII) of Wi-Fi users.",
      ],
    },
    {
      heading: "Cache and limits",
      paragraphs: [
        "Guest data is cached for 24 hours, Lead/Account data for 1 hour; the cache is cleared after each ETL run. Limit: 60 requests/minute for Guests (by IP). Email file exports have per-tier quotas (Lead 3/day, Account 5/day) — see the Account pages when available.",
      ],
    },
  ],
  sourceNote:
    "Content follows the Data API framework (§1, §2, §5, §6, §7). This page will read from the CMS once a Methodology article is published.",
};

export const METHODOLOGY_CONTENT: Record<Locale, MethodologyContent> = { vi, en };
