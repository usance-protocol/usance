import type { RateRecord } from "./types";

const W = 640;
const H = 220;

export function chartScale(records: readonly RateRecord[]): { low: number; high: number } {
  const rates = records.map((record) => record.rateBp);
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  const pad = Math.max(25, Math.round((high - low) * 0.2));
  return { low: Math.max(0, low - pad), high: high + pad };
}

export function StepChart({ records }: { records: readonly RateRecord[] }) {
  if (records.length === 0) return null;
  const ordered = [...records].sort((a, b) => a.auctionId - b.auctionId);
  const { low, high } = chartScale(ordered);
  const y = (bp: number) => H - ((bp - low) / Math.max(1, high - low)) * H;
  const step = W / ordered.length;
  const path = ordered
    .map(
      (record, index) =>
        `${index === 0 ? "M" : "L"}${index * step} ${y(record.rateBp)}H${(index + 1) * step}`
    )
    .join("");
  const ticks = [high, (high + low) / 2, low];
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-[auto_1fr] gap-4">
        <div
          aria-hidden="true"
          className="tabular flex h-[220px] flex-col justify-between text-right text-[12px] text-ink-2"
        >
          {ticks.map((tick) => (
            <span key={tick}>{(tick / 100).toFixed(2)}%</span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-[220px] w-full border-b border-l border-rule-strong"
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <line
              key={tick}
              x1="0"
              x2={W}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-rule"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={path}
            fill="none"
            className="stroke-accent"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <figcaption className="text-small text-ink-2">
        Each step is one cleared auction, oldest on the left. The table below has every value.
      </figcaption>
    </figure>
  );
}
