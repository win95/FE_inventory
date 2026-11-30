import type { ReactNode } from "react";

export function PageShell({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1>{title}</h1>
      {children}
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