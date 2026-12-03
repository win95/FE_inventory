import type { ReactNode } from "react";

// Khung trang tĩnh / trang chi tiết chưa có template riêng.
// Header là sticky (chiếm chỗ trong flow) nên không cần bù pt-24; chỉ
// cần typography và khoảng cách đủ để H1 không còn là chữ mặc định
// trình duyệt nằm sát mép, trông như trang trống.
export function PageShell({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
      <div className="mt-6 max-w-3xl space-y-4 text-base leading-7 text-ink [&_a]:font-semibold [&_a]:text-brand [&_a]:hover:underline [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}

export function EntityList({
  items,
}: {
  items: { href: string; label: string; meta?: string }[];
}) {
  if (items.length === 0) return <p>—</p>;
  return (
    <ul>
      {items.map((item) => (
        <li key={item.href}>
          <a href={item.href}>{item.label}</a>
          {item.meta ? ` — ${item.meta}` : null}
        </li>
      ))}
    </ul>
  );
}
