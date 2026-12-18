// Biểu đồ % ngang — chương 03 report story (template 15).
// Mỗi bar: nhãn + thanh tỉ lệ theo % + giá trị %. Percent kẹp 0–100.
export default function ChartBars({ bars, note }: { bars: { label: string; percent: number }[]; note?: string }) {
  if (bars.length === 0) return null;
  const max = Math.max(...bars.map((b) => Math.min(100, Math.max(0, b.percent))), 1);
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      {note ? <p className="text-[15px] leading-6 text-neutral-500">{note}</p> : null}
      {bars.map((bar) => {
        const pct = Math.min(100, Math.max(0, bar.percent));
        return (
          <div key={bar.label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[15px] leading-6 font-semibold text-ink">{bar.label}</span>
              <span className="shrink-0 text-[15px] leading-6 font-bold text-ink tabular-nums">{pct}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100" role="img" aria-label={`${bar.label}: ${pct}%`}>
              <div className="h-full rounded-full bg-[#10AD5E]" style={{ width: `${Math.round((pct / max) * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
