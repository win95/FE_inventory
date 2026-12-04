import { connection } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AccountLogoutButton from "@/components/AccountLogoutButton";
import AccountTabs from "@/components/AccountTabs";
import { PageShell } from "@/components/page-shell";
import { fetchDocuments, fetchHistory, fetchMe, fetchSavedViews } from "@/lib/api";
import { translate, type Locale } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  return pageMetadata({
    locale: loc,
    path: "/account",
    title: translate(loc, "auth.accountTitle"),
    description: translate(loc, "auth.accountTitle"),
  });
}

// Trang tài khoản (FE 69, Đợt 4; template 26): 4 tab Saved views /
// History / Documents / Profile, số đếm lấy từ API thật. Trang
// request-time: đọc cookie phiên rồi gọi BE phía server (trình duyệt
// không giữ JWT). Không cookie / BE 401 thì về /signin (middleware đã
// chặn ở lớp ngoài, đây là chốt chặn cuối — token hết hạn / đã thu hồi
// thì BE từ chối ở đây). Tab chuyển phía client (AccountTabs) nhưng dữ
// liệu load phía server: cả 4 danh sách fetch song song ở đây; danh sách
// nào BE lỗi thì hiện empty state trung thực thay vì vỡ trang.
export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) redirect(`/${loc}/signin?next=/${loc}/account`);
  const profile = await fetchMe(token, loc).catch(() => null);
  if (!profile) redirect(`/${loc}/signin?next=/${loc}/account`);
  const [views, history, documents] = await Promise.all([
    fetchSavedViews(token, loc).catch(() => ({ views: [], total: 0, limit: 50, offset: 0 })),
    fetchHistory(token, loc).catch(() => ({ history: [], total: 0, limit: 50, offset: 0 })),
    fetchDocuments(token, loc).catch(() => ({ documents: [], total: 0, limit: 50, offset: 0 })),
  ]);

  const subtitleParts = [profile.name, profile.company].filter(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
  subtitleParts.push(translate(loc, "account.subtitle"));

  return (
    <PageShell title={translate(loc, "auth.accountTitle")}>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <span className="text-[15px] text-neutral-500">{subtitleParts.join(" · ")}</span>
        <AccountLogoutButton />
      </div>
      <AccountTabs profile={profile} views={views} history={history} documents={documents} />
    </PageShell>
  );
}
