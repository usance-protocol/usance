"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { percent, usdc, wholeUsdc, type TenorRate } from "@/features/market";
import { ChartEmpty } from "./ChartEmpty";
import { rateTicks } from "./ticks";

const W = 840;
const H = 300;
const TOP = 16;
const BOTTOM = 262;
const LEFT = 8;
const RIGHT = 60;
const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Spark({ values, on }: { values: number[]; on: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const d = values
    .map(
      (value, i) =>
        `${i === 0 ? "M" : "L"}${(i / (values.length - 1)) * 80} ${22 - ((value - min) / Math.max(1, max - min)) * 18}`
    )
    .join(" ");
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20" aria-hidden="true">
      <path d={d} fill="none" strokeWidth="1.5" className={on ? "stroke-ground" : "stroke-ink"} />
    </svg>
  );
}

export function TermRateChart({ tenors }: { tenors: TenorRate[] }) {
  const [index, setIndex] = useState(Math.max(0, tenors.length - 1));
  const tenor = tenors[index] ?? tenors[0];
  const rates = tenor?.history.map((point) => point.rateBp) ?? [];
  const volumes = tenor?.history.map((point) => wholeUsdc(point.matched)) ?? [];
  const count = rates.length;
  const [hover, setHover] = useState<number | null>(null);
  if (!tenor) return null;

  const ticks = rateTicks(rates);
  const min = ticks[0] ?? 0;
  const max = ticks[ticks.length - 1] ?? 1;
  const x = (i: number) => LEFT + (i / (count - 1)) * (W - LEFT - RIGHT);
  const y = (bp: number) => BOTTOM - ((bp - min) / (max - min)) * (BOTTOM - TOP);
  const line = rates.map((bp, i) => `${i === 0 ? "M" : "L"}${x(i)} ${y(bp)}`).join(" ");
  const area = `${line} L${x(count - 1)} ${BOTTOM} L${x(0)} ${BOTTOM} Z`;
  const at = hover ?? count - 1;
  const mark = tenor.rateBp;
  const code = `await feed.term_rate({ term_days: ${tenor.termDays} })`;

  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Benchmark by loan length"
        className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3"
      >
        {tenors.map((item, i) => {
          const on = i === index;
          const value = item.rateBp;
          return (
            <button
              key={item.termDays}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setIndex(i);
                setHover(null);
              }}
              className={`flex items-end justify-between gap-4 p-5 text-left transition-colors ${on ? "bg-ink text-ground" : "bg-raised hover:bg-ground"}`}
            >
              <span className="flex flex-col gap-2">
                <span className={`text-small ${on ? "opacity-70" : "text-ink-2"}`}>
                  Usance {item.termDays}-day term rate
                </span>
                <span className="tabular text-[1.75rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
                  {value === null ? "Not yet published" : percent(value)}
                </span>
              </span>
              <Spark values={item.history.map((point) => point.rateBp)} on={on} />
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 border border-rule bg-raised lg:grid-cols-[minmax(0,1fr)_20rem]">
        <figure className="flex min-w-0 flex-col gap-4 p-6 lg:border-r lg:border-rule">
          {count === 0 ? <ChartEmpty termDays={tenor.termDays} /> : null}
          {count > 0 ? (
            <figcaption className="flex flex-wrap items-end justify-between gap-4">
              <span className="flex flex-col gap-1">
                <span className="text-small text-ink-2">
                  {hover === null ? "Latest auction" : `${count - 1 - at} auctions ago`}
                </span>
                <span className="flex items-baseline gap-3">
                  <span className="tabular text-[2rem] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
                    {percent(rates[at] ?? 0)}
                  </span>
                  <span className="tabular text-small text-ink-2">
                    {usdc(volumes[at] ?? 0)} matched
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-5 text-small text-ink-2">
                <span className="flex items-center gap-2">
                  <span className="h-[2px] w-4 bg-cobalt" />
                  Auction rate
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-0 w-4 border-t border-dashed border-ink" />
                  Benchmark
                </span>
              </span>
            </figcaption>
          ) : null}
          {count > 1 ? (
            <>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full touch-none select-none"
                role="img"
                aria-label={`Rates of the last ${count} ${tenor.termDays}-day auctions${mark === null ? "" : `; benchmark ${percent(mark)}`}`}
                onPointerMove={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  const local = ((event.clientX - box.left) / box.width) * W;
                  setHover(
                    Math.max(
                      0,
                      Math.min(
                        count - 1,
                        Math.round(((local - LEFT) / (W - LEFT - RIGHT)) * (count - 1))
                      )
                    )
                  );
                }}
                onPointerLeave={() => setHover(null)}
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
                <path key={`area-${tenor.termDays}`} d={area} className="fade-up fill-cobalt/8" />
                {mark === null ? null : (
                  <line
                    x1={LEFT}
                    x2={W - RIGHT}
                    y1={y(mark)}
                    y2={y(mark)}
                    className="stroke-ink"
                    strokeDasharray="5 5"
                    strokeWidth="1.25"
                  />
                )}
                <path
                  key={`line-${tenor.termDays}`}
                  d={line}
                  fill="none"
                  pathLength={1}
                  className="chart-draw stroke-cobalt"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <line
                  x1={x(at)}
                  x2={x(at)}
                  y1={TOP}
                  y2={BOTTOM}
                  className="stroke-ink/30"
                  strokeDasharray="3 4"
                />
                <rect
                  x={x(at) - 5}
                  y={y(rates[at] ?? 0) - 5}
                  width="10"
                  height="10"
                  className="fill-cobalt stroke-raised"
                  strokeWidth="2"
                />
                <line
                  x1={LEFT}
                  x2={W - RIGHT}
                  y1={BOTTOM}
                  y2={BOTTOM}
                  className="stroke-rule-strong"
                  strokeOpacity="0.5"
                />
              </svg>
              <div className="flex justify-between text-[0.75rem] text-ink-3">
                <span>{count} auctions ago</span>
                <span>Latest</span>
              </div>
            </>
          ) : null}
        </figure>

        <aside className="flex flex-col gap-6 border-t border-rule p-6 lg:border-t-0">
          <div className="flex flex-col gap-1">
            <span className="text-small text-ink-2">{tenor.termDays}-day benchmark</span>
            <span className="tabular text-[2rem] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
              {mark === null ? "Not yet published" : percent(mark)}
            </span>
            {mark === null ? (
              <span className="text-small text-ink-2">
                The rate feed publishes it once enough auctions have cleared in its window.
              </span>
            ) : null}
          </div>
          <dl className="flex flex-col divide-y divide-rule border-y border-rule text-small">
            <div className="flex flex-col gap-1 py-3">
              <dt className="text-ink-3">Method</dt>
              <dd>The middle rate of recent auctions, weighted by how much each one matched</dd>
            </div>
            <div className="flex flex-col gap-1 py-3">
              <dt className="text-ink-3">Same approach as</dt>
              <dd>SOFR, published by the New York Fed</dd>
            </div>
            <div className="flex flex-col gap-1 py-3">
              <dt className="text-ink-3">Published by</dt>
              <dd>The rate feed contract, on chain, readable by any app</dd>
            </div>
          </dl>
          <div className="flex items-center gap-2 border border-rule bg-ground py-2 pr-2 pl-3">
            <code className="mono-87 min-w-0 flex-1 truncate font-mono text-[11px] text-ink-2">
              {code}
            </code>
            <CopyButton value={code} label="Copy the call" />
          </div>
          <Link
            href="/docs/concepts/term-rate"
            className="group mt-auto inline-flex items-center gap-1.5 text-small font-semibold text-link"
          >
            How the rate is formed{" "}
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              {...icon}
            />
          </Link>
        </aside>
      </div>
    </div>
  );
}
