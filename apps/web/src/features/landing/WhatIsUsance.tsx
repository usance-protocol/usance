"use client";

import { useInView } from "./useInView";

const BIDS = [
  { x: 18, y: 26, delay: 0 },
  { x: 58, y: 70, delay: 90 },
  { x: 98, y: 40, delay: 180 },
  { x: 138, y: 84, delay: 270 },
  { x: 178, y: 32, delay: 360 },
  { x: 218, y: 62, delay: 450 },
];
const RATE_Y = 56;

function OneRate({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 260 112" className="h-full w-full" aria-hidden="true">
      <line
        x1="8"
        x2="252"
        y1={RATE_Y}
        y2={RATE_Y}
        className="stroke-cobalt transition-[stroke-dashoffset] duration-[1100ms] ease-out"
        strokeWidth="2"
        strokeDasharray="244"
        strokeDashoffset={on ? 0 : 244}
        style={{ transitionDelay: "650ms" }}
      />
      {BIDS.map((bid) => (
        <g
          key={bid.x}
          className="transition-transform duration-700 ease-[cubic-bezier(0.33,1,0.68,1)]"
          style={{
            transform: `translateY(${on ? RATE_Y - bid.y : 0}px)`,
            transitionDelay: `${bid.delay}ms`,
          }}
        >
          <rect
            x={bid.x}
            y={bid.y - 9}
            width="24"
            height="18"
            className={`transition-colors duration-500 ${on ? "fill-cobalt" : "fill-ink/15"}`}
            style={{ transitionDelay: `${bid.delay + 500}ms` }}
          />
          <rect
            x={bid.x + 8}
            y={bid.y - 4}
            width="8"
            height="8"
            className={`transition-opacity duration-300 ${on ? "fill-white opacity-90" : "fill-ink/40 opacity-100"}`}
            style={{ transitionDelay: `${bid.delay + 500}ms` }}
          />
        </g>
      ))}
    </svg>
  );
}

function Fixed({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 260 112" className="h-full w-full" aria-hidden="true">
      <line x1="16" x2="244" y1="78" y2="78" className="stroke-ink/20" strokeWidth="1" />
      {[16, 72, 130, 188, 244].map((x) => (
        <line key={x} x1={x} x2={x} y1="74" y2="82" className="stroke-ink/30" strokeWidth="1" />
      ))}
      <text x="16" y="100" className="fill-ink-3 font-mono text-[9px]">
        Day 0
      </text>
      <text x="244" y="100" textAnchor="end" className="fill-ink-3 font-mono text-[9px]">
        Day 91
      </text>
      <line
        x1="16"
        x2="244"
        y1="40"
        y2="40"
        className="stroke-cobalt transition-[stroke-dashoffset] duration-[1400ms] ease-out"
        strokeWidth="2.5"
        strokeDasharray="228"
        strokeDashoffset={on ? 0 : 228}
      />
      <text x="16" y="28" className="fill-ink-2 font-mono text-[9px] tracking-[0.08em]">
        RATE, FIXED
      </text>
      <g className={on ? "motion-safe:animate-[travel_6s_linear_infinite]" : ""}>
        <rect x="10" y="34" width="12" height="12" className="fill-ink" />
      </g>
    </svg>
  );
}

const NODES = [
  { x: 40, y: 26 },
  { x: 40, y: 86 },
  { x: 220, y: 26 },
  { x: 220, y: 86 },
  { x: 130, y: 12 },
  { x: 130, y: 100 },
];

function Anyone({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 260 112" className="h-full w-full" aria-hidden="true">
      {NODES.map((node, index) => (
        <g key={`${node.x}-${node.y}`}>
          <line
            x1={node.x}
            y1={node.y}
            x2="130"
            y2="56"
            className={`stroke-ink/20 ${on ? "motion-safe:animate-[link-pulse_4.8s_ease-in-out_infinite]" : ""}`}
            strokeWidth="1.25"
            style={{ animationDelay: `${index * 800}ms` }}
          />
          <rect
            x={node.x - 6}
            y={node.y - 6}
            width="12"
            height="12"
            className={`fill-ink/25 transition-opacity duration-500 ${on ? "opacity-100 motion-safe:animate-[node-pulse_4.8s_ease-in-out_infinite]" : "opacity-40"}`}
            style={{ animationDelay: `${index * 800}ms`, transitionDelay: `${index * 80}ms` }}
          />
        </g>
      ))}
      <rect x="112" y="38" width="36" height="36" className="fill-ink" />
      <rect x="125" y="51" width="10" height="10" className="fill-cobalt" />
    </svg>
  );
}

const FACTS = [
  {
    title: "One rate for everyone",
    body: "Every order stays sealed until bidding closes. Then the auction finds the single rate that matches the most money, and everyone matched gets it.",
    Art: OneRate,
  },
  {
    title: "Fixed until the last day",
    body: "The rate and the repayment are known on day zero. Nobody can raise the rate or call the loan early while the collateral covers it.",
    Art: Fixed,
  },
  {
    title: "No operator in the way",
    body: "Clearing, settlement and refunds are open to any account, and settlement and refunds can never be paused. If Usance's own services stop, anyone can finish an auction.",
    Art: Anyone,
  },
];

export function WhatIsUsance() {
  const { ref, seen } = useInView<HTMLOListElement>(0.3);
  return (
    <ol ref={ref} className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
      {FACTS.map(({ title, body, Art }, index) => (
        <li
          key={title}
          className="group relative flex flex-col bg-raised transition-colors duration-300 hover:bg-ground"
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-cobalt transition-transform duration-500 group-hover:scale-x-100"
          />
          <div className="relative aspect-[260/112] border-b border-rule bg-[radial-gradient(rgb(42_45_58/0.07)_1px,transparent_1px)] bg-[size:14px_14px] px-6 py-5 dark:bg-[radial-gradient(rgb(236_235_230/0.07)_1px,transparent_1px)]">
            <Art on={seen} />
          </div>
          <div className="flex flex-col gap-3 p-7">
            <span className="mono-87 font-mono text-[11px] tracking-[0.12em] text-ink-3">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{title}</h3>
            <p className="leading-[1.65] text-ink-2">{body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
