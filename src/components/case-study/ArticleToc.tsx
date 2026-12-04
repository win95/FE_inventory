// Mục lục "ON THIS PAGE" (template 16) — nav tĩnh theo section thật sự
// render trên trang (trang truyền đúng các section có dữ liệu; section
// trống đã bị ẩn thì không có trong danh sách này).
// Ít hơn 2 section thì không render nav (mục lục 1 mục chỉ thêm nhiễu).
export interface TocSection {
  id: string;
  label: string;
}

export default function ArticleToc({ sections, title }: { sections: TocSection[]; title: string }) {
  if (sections.length < 2) return null;
  return (
    <nav
      aria-label={title}
      className="flex flex-col gap-1 rounded-xl border border-border bg-white p-5"
    >
      <span className="mb-1.5 text-[13px] font-bold tracking-wider text-neutral-500 uppercase">{title}</span>
      {sections.map((s, i) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          className={`flex min-h-10 items-center border-l-2 py-1 pl-3 text-[15px] no-underline ${
            i === 0
              ? "border-brand font-semibold text-ink"
              : "border-border text-neutral-500 hover:text-ink"
          }`}
        >
          {s.label}
        </a>
      ))}
    </nav>
  );
}
