import { connection } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AccountLogoutButton from "@/components/AccountLogoutButton";
import { PageShell } from "@/components/page-shell";
import { fetchMe } from "@/lib/api";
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

// Trang tài khoản tối thiểu (FE 69 — chỉ hồ sơ + đăng xuất, KHÔNG làm
// views/history/documents ở đợt này). Trang request-time: đọc cookie phiên
// rồi gọi BE GET /v1/me phía server (trình duyệt không giữ JWT). Không
// cookie / BE 401 thì về /signin (middleware đã chặn ở lớp ngoài, đây là
// chốt chặn cuối — token hết hạn / đã thu hồi thì BE từ chối ở đây).
export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  await connection();
  const { locale } = await params;
  const loc = (locale === "en" ? "en" : "vi") as Locale;
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) redirect(`/${loc}/signin?next=/${loc}/account`);
  const profile = await fetchMe(token, loc).catch(() => null);
  if (!profile) redirect(`/${loc}/signin?next=/${loc}/account`);

  const fields: { label: string; value: string | null }[] = [
    { label: translate(loc, "form.email"), value: profile.email },
    { label: translate(loc, "form.name"), value: profile.name },
    { label: translate(loc, "form.phone"), value: profile.phone },
    { label: translate(loc, "lead.company"), value: profile.company },
    { label: translate(loc, "lead.industry"), value: profile.industry },
    { label: translate(loc, "lead.brand"), value: profile.brand },
    {
      label: translate(loc, "lead.regions"),
      value: profile.regions.length > 0 ? profile.regions.join(", ") : null,
    },
  ];

  return (
    <PageShell title={translate(loc, "auth.accountTitle")}>
      {profile.emailVerified === false && (
        <p role="status" className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          {translate(loc, "auth.accountNotVerified")}
        </p>
      )}
      <dl className="mt-6 grid gap-3">
        {fields.map((f) => (
          <div key={f.label} className="flex flex-wrap gap-2 text-sm">
            <dt className="w-36 shrink-0 font-medium text-ink">{f.label}</dt>
            <dd className="text-neutral-500">{f.value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-8 text-lg font-bold text-ink">{translate(loc, "auth.accountGrants")}</h2>
      {profile.grants.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">{translate(loc, "auth.accountNoGrants")}</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {profile.grants.map((g) => (
            <li key={`${g.dimension}:${g.value}`} className="text-sm text-neutral-500">
              {g.dimension}: {g.value}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8">
        <AccountLogoutButton />
      </div>
    </PageShell>
  );
}
