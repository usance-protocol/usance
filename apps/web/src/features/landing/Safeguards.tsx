"use client";

import type { ReactNode } from "react";
import { MARKET_TERMS } from "@/features/market";
import { useInView } from "./useInView";

function Cover() {
  const start = MARKET_TERMS.initialMarginBps / 100;
  const floor = MARKET_TERMS.maintenanceMarginBps / 100;
  const at = (value: number) => `${((value - 90) / 50) * 100}%`;
  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[4.75rem]">
        <div className="absolute inset-x-0 top-6 h-2 bg-sunken" />
        <div
          className="sg-grow absolute top-6 left-0 h-2 origin-left bg-ink"
          style={{ width: at(start) }}
        />
        <div className="absolute top-6 h-2 bg-loss/70" style={{ left: 0, width: at(floor) }} />
        <div
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-1 text-loss"
          style={{ left: at(floor) }}
        >
          <span className="text-[0.75rem] font-semibold whitespace-nowrap">
            Sold below {floor} %
          </span>
          <span className="h-7 w-px bg-current" />
        </div>
        <div
          className="absolute top-6 flex -translate-x-1/2 flex-col items-center gap-1 text-ink"
          style={{ left: at(start) }}
        >
          <span className="h-7 w-px bg-current" />
          <span className="text-[0.75rem] font-semibold whitespace-nowrap">
            Starts at {start} %
          </span>
        </div>
        <span
          className="sg-pop absolute top-[18px] size-4 -translate-x-1/2 bg-cobalt"
          style={{ left: at(start) }}
        />
      </div>
      <div className="flex justify-between gap-3 text-[0.75rem] whitespace-nowrap text-ink-3">
        <span>90 %</span>
        <span className="truncate max-sm:hidden">Collateral value as a share of what is owed</span>
        <span>140 %</span>
      </div>
    </div>
  );
}

function Sealed() {
  return (
    <svg viewBox="0 0 200 92" className="w-full" aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <g key={row} className="sg-rise" style={{ animationDelay: `${row * 120}ms` }}>
          <rect
            x="16"
            y={8 + row * 28}
            width="120"
            height="20"
            className="fill-raised stroke-rule-strong"
            strokeOpacity="0.6"
          />
          <rect x="26" y={16 + row * 28} width="52" height="4" className="fill-ink/30" />
          <rect x="122" y={14 + row * 28} width="8" height="8" className="fill-cobalt" />
        </g>
      ))}
      <rect x="152" y="30" width="32" height="32" className="fill-ink" />
      <rect x="161" y="44" width="14" height="11" className="fill-raised" />
      <path
        d="M163 44 V38 a5 5 0 0 1 10 0 V44"
        fill="none"
        className="stroke-raised"
        strokeWidth="2.5"
      />
    </svg>
  );
}

function Prices() {
  return (
    <svg viewBox="0 0 200 92" className="w-full" aria-hidden="true">
      {[18, 46, 74].map((y, index) => (
        <g key={y}>
          <rect x="12" y={y - 6} width="34" height="12" className="fill-ink/15" />
          <path
            d={`M46 ${y} C 96 ${y}, 104 46, 150 46`}
            fill="none"
            className="sg-draw stroke-ink"
            strokeWidth="1.5"
            pathLength={1}
            style={{ animationDelay: `${index * 140}ms` }}
          />
        </g>
      ))}
      <rect x="150" y="34" width="24" height="24" className="sg-pop fill-cobalt" />
    </svg>
  );
}

function FallingSale() {
  const steps = [12, 22, 32, 42, 52, 62];
  return (
    <svg viewBox="0 0 200 92" className="w-full" aria-hidden="true">
      <line x1="8" y1="84" x2="192" y2="84" className="stroke-rule-strong" strokeOpacity="0.6" />
      <path
        d={steps
          .map((y, i) => `${i === 0 ? "M" : "L"}${8 + i * 30} ${y} H${38 + i * 30}`)
          .join(" ")}
        fill="none"
        className="sg-draw stroke-ink"
        strokeWidth="2"
        pathLength={1}
      />
      <line x1="8" y1="50" x2="192" y2="50" className="stroke-cobalt" strokeDasharray="3 4" />
      <rect
        x="125"
        y="44"
        width="12"
        height="12"
        className="sg-pop fill-cobalt"
        style={{ animationDelay: "700ms" }}
      />
    </svg>
  );
}

function Delay() {
  return (
    <svg viewBox="0 0 200 92" className="w-full" aria-hidden="true">
      <line x1="10" y1="46" x2="190" y2="46" className="stroke-rule-strong" strokeOpacity="0.6" />
      <rect x="10" y="40" width="12" height="12" className="fill-ink" />
      <rect x="40" y="43" width="110" height="6" className="sg-grow origin-left fill-ink/25" />
      <rect x="178" y="40" width="12" height="12" className="fill-ink" />
      <g className="sg-pop" style={{ animationDelay: "800ms" }}>
        <rect x="88" y="22" width="20" height="20" className="fill-cobalt" />
        <rect x="94" y="28" width="8" height="8" className="fill-white" />
      </g>
    </svg>
  );
}

function Keys() {
  return (
    <svg viewBox="0 0 200 92" className="w-full" aria-hidden="true">
      {[
        { y: 16, label: "Ed25519" },
        { y: 52, label: "ML-DSA" },
      ].map((key, index) => (
        <g key={key.label} className="sg-rise" style={{ animationDelay: `${index * 150}ms` }}>
          <rect
            x="14"
            y={key.y}
            width="104"
            height="24"
            className="fill-raised stroke-rule-strong"
            strokeOpacity="0.6"
          />
          <text x="26" y={key.y + 16} className="fill-ink text-[10px] font-semibold">
            {key.label}
          </text>
          <path d={`M118 ${key.y + 12} H150`} className="stroke-ink" strokeWidth="1.5" />
        </g>
      ))}
      <rect
        x="150"
        y="30"
        width="34"
        height="34"
        className="sg-pop fill-ink"
        style={{ animationDelay: "400ms" }}
      />
      <path d="M159 47 l6 6 l11 -13" fill="none" className="stroke-raised" strokeWidth="3" />
    </svg>
  );
}

const ITEMS: { phase: string; title: string; body: string; art: ReactNode; wide?: boolean }[] = [
  {
    phase: "During the loan",
    title: "Every loan is backed by more than it is worth",
    body: "Borrowers post collateral worth more than they will repay: 120 % for CETES and 105 % for the stand-ins. If its value slips below 110 % or 102.5 %, it is sold to repay lenders, long before the loan is at risk.",
    art: <Cover />,
    wide: true,
  },
  {
    phase: "Before the rate is set",
    title: "Bids stay sealed",
    body: "Each bid is a fingerprint tied to the bidder, the auction and the network. Nobody can read a rate, copy it or bid around it until bidding closes.",
    art: <Sealed />,
  },
  {
    phase: "During the loan",
    title: "Prices are checked, not trusted",
    body: "Every price is the middle of several independent sources. Stale, scattered or out-of-range prices are refused, and one bad source cannot move the result.",
    art: <Prices />,
  },
  {
    phase: "If something goes wrong",
    title: "A fair sale, step by step",
    body: "Security is sold at a price that starts high and steps down until a buyer steps in. Lenders are paid first, and any shortfall is shared in proportion to what each is owed.",
    art: <FallingSale />,
  },
  {
    phase: "Always",
    title: "No change happens overnight",
    body: "Every change to Usance waits in public for a set delay before it can take effect. A separate guardian key can stop a change or pause new auctions.",
    art: <Delay />,
  },
  {
    phase: "Always",
    title: "Keys ready for quantum computers",
    body: "Usance's own control keys need two signatures for every action, one of them ML-DSA, a scheme built to resist quantum computers.",
    art: <Keys />,
  },
];

const FACTS: { title: string; body: string }[] = [
  {
    title: "Your keys, your funds",
    body: "Your wallet signs every action. Usance never holds your keys.",
  },
  { title: "Anyone can settle", body: "Results never depend on who runs the final step." },
  {
    title: "Checkable on chain",
    body: "Every contract, address and transaction is public on Stellar.",
  },
];

function Card({ item }: { item: (typeof ITEMS)[number] }) {
  const { ref, seen } = useInView<HTMLElement>(0.4);
  return (
    <article
      ref={ref}
      data-seen={seen}
      className={`flex flex-col gap-6 bg-raised p-7 transition-colors hover:bg-ground ${item.wide ? "md:col-span-2 lg:col-span-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-12" : ""}`}
    >
      <div className="flex flex-col gap-3">
        <span className="text-[0.75rem] font-semibold tracking-[0.04em] text-link uppercase">
          {item.phase}
        </span>
        <h3
          className={`font-[480] tracking-[-0.02em] [font-stretch:110%] ${item.wide ? "text-[clamp(1.5rem,2.4vw,2rem)] leading-tight" : "text-[1.375rem] leading-snug"}`}
        >
          {item.title}
        </h3>
        <p className="text-[0.9375rem] leading-relaxed text-ink-2">{item.body}</p>
      </div>
      <div className={item.wide ? "" : "mt-auto border-t border-rule pt-6"}>{item.art}</div>
    </article>
  );
}

export function Safeguards() {
  return (
    <div>
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2 lg:grid-cols-3">
        {ITEMS.map((item) => (
          <Card key={item.title} item={item} />
        ))}
        <article className="flex flex-col gap-6 bg-ink p-7 text-ground">
          <span className="text-[0.75rem] font-semibold tracking-[0.04em] uppercase opacity-70">
            Your funds
          </span>
          <ul className="flex flex-col gap-5">
            {FACTS.map((fact) => (
              <li key={fact.title} className="flex items-start gap-3">
                <span className="mt-2 size-2 shrink-0 bg-cobalt" />
                <span className="flex flex-col gap-1">
                  <span className="text-[1.0625rem] font-semibold">{fact.title}</span>
                  <span className="text-small opacity-70">{fact.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </div>
  );
}
