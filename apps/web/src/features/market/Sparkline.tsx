export function Sparkline({ history }: { history: number[] }) {
  if (history.length < 2) return null;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const w = 120;
  const h = 32;
  const y = (bp: number) => h - ((bp - min) / Math.max(1, max - min)) * (h - 4) - 2;
  const d = history.reduce(
    (path, bp, index) =>
      index === 0 ? `M0 ${y(bp)}` : `${path}H${(index / (history.length - 1)) * w}V${y(bp)}`,
    ""
  );
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-28" aria-hidden="true">
      <path d={d} fill="none" className="stroke-ink" strokeWidth="1.75" />
    </svg>
  );
}
