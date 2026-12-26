"use client";

import { useState } from "react";
import { percent, usdc, wholeUsdc, type TenorRate } from "@/features/market";
import { ChartEmpty } from "./ChartEmpty";
import { rateTicks } from "./ticks";

const W = 760;
const H = 250;
const TOP = 12;
const RATE_BOTTOM = 160;
const BAR_TOP = 182;
const BOTTOM = 238;
const LEFT = 4;
const RIGHT = 58;

export function RateChart({ tenor }: { tenor: TenorRate }) {
  const rates = tenor.history.map((point) => point.rateBp);
  const volumes = tenor.history.map((point) => wholeUsdc(point.matched));
  const count = rates.length;
  const [hover, setHover] = useState(count - 1);
  if (count === 0) return <ChartEmpty termDays={tenor.termDays} />;
  const ticks = rateTicks(rates);
  const min = ticks[0] ?? 0;
  const max = ticks[ticks.length - 1] ?? 1;
  const peak = Math.max(1, ...volumes);
  const step = (W - LEFT - RIGHT) / count;
  const x = (i: number) => LEFT + step * i + step / 2;
  const y = (bp: number) => RATE_BOTTOM - ((bp - min) / (max - min)) * (RATE_BOTTOM - TOP);
  const path =
    rates.reduce(
      (d, bp, i) =>
        i === 0 ? `M${LEFT} ${y(bp)} H${x(i)}` : `${d} H${x(i) - step / 2} V${y(bp)} H${x(i)}`,
      ""
    ) + ` H${W - RIGHT}`;
  const at = hover;
  const rate = rates[at] ?? 0;
  const matched = volumes[at] ?? 0;

  return (
    <figure className="flex flex-col gap-5">
      <figcaption className="flex flex-wrap items-end justify-between gap-4">
        <span className="flex flex-col gap-1.5">
          <span className="text-small text-ink-2">
            {at === count - 1 ? "Latest auction" : `${count - 1 - at} auctions ago`}
          </span>
          <span className="flex items-baseline gap-3">
            <span className="tabular text-[2.25rem] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
              {percent(rate)}
            </span>
            <span className="tabular text-small text-ink-2">{usdc(matched)} matched</span>
          </span>
        </span>
        <span className="flex items-center gap-5 text-small text-ink-2">
          <span className="flex items-center gap-2">
            <span className="h-[2px] w-4 bg-ink" />
            Rate
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 bg-ink/25" />
            USDC matched
          </span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={`Rates of the last ${count} ${tenor.termDays}-day auctions, from ${percent(rates[0] ?? 0)} to ${percent(rates[count - 1] ?? 0)}`}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const local = ((event.clientX - box.left) / box.width) * W;
          setHover(Math.max(0, Math.min(count - 1, Math.floor((local - LEFT) / step))));
        }}
        onPointerLeave={() => setHover(count - 1)}
      >
        {ticks.map((bp) => (
          <g key={bp}>
            <line
              x1={LEFT}
              x2={W - RIGHT}
              y1={y(bp)}
              y2={y(bp)}
              className="stroke-rule"
              strokeDasharray="2 4"
            />
            <text
              x={W - RIGHT + 10}
              y={y(bp) + 4}
              className="tabular fill-ink-3 text-[11px] max-sm:hidden"
            >
              {(bp / 100).toFixed(2)} %
            </text>
          </g>
        ))}
        <rect
          x={x(at) - step / 2}
          y={TOP - 6}
          width={step}
          height={BOTTOM - TOP + 6}
          className="fill-ink/[0.04]"
        />
        <path
          d={path}
          fill="none"
          pathLength={1}
          className="chart-draw stroke-ink"
          strokeWidth="2"
        />
        {rates.map((bp, i) => (
          <rect
            key={i}
            x={x(i) - 3.5}
            y={y(bp) - 3.5}
            width="7"
            height="7"
            className={i === at ? "fill-cobalt" : "fill-ink"}
          />
        ))}
        <line
          x1={LEFT}
          x2={W - RIGHT}
          y1={BOTTOM}
          y2={BOTTOM}
          className="stroke-rule-strong"
          strokeOpacity="0.5"
        />
        {volumes.map((amount, i) => {
          const height = (amount / peak) * (BOTTOM - BAR_TOP);
          return (
            <rect
              key={i}
              x={x(i) - step * 0.28}
              y={BOTTOM - height}
              width={step * 0.56}
              height={height}
              className={`chart-grow ${i === at ? "fill-cobalt" : "fill-ink/20"}`}
              style={{ animationDelay: `${i * 40}ms` }}
            />
          );
        })}
      </svg>
    </figure>
  );
}
