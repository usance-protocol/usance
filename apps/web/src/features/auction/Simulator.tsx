"use client";

import { motion } from "motion/react";
import { useId, useState } from "react";
import { clear, type Order } from "./clearing";
import { bidFill, offerFill } from "./fills";

interface Party {
  name: string;
  side: "borrow" | "lend";
  amount: number;
  tick: number;
}

const START: Party[] = [
  { name: "Mr A", side: "borrow", amount: 1_000_000, tick: 500 },
  { name: "Borrower 2", side: "borrow", amount: 400_000, tick: 480 },
  { name: "Borrower 3", side: "borrow", amount: 600_000, tick: 430 },
  { name: "Mr B", side: "lend", amount: 1_000_000, tick: 450 },
  { name: "Lender 2", side: "lend", amount: 500_000, tick: 470 },
  { name: "Lender 3", side: "lend", amount: 800_000, tick: 520 },
];

const MIN = 350;
const MAX = 600;
const W = 640;
const H = 300;
const pct = (tick: number) => `${(tick / 100).toFixed(2)} %`;
const money = (amount: number) => new Intl.NumberFormat("en-US").format(amount);

export function Simulator() {
  const [parties, setParties] = useState(START);
  const id = useId();
  const offers: Order[] = parties
    .filter((p) => p.side === "lend")
    .map(({ tick, amount }) => ({ tick, amount }));
  const bids: Order[] = parties
    .filter((p) => p.side === "borrow")
    .map(({ tick, amount }) => ({ tick, amount }));
  const outcome = clear(offers, bids, 0);
  const total = Math.max(
    ...[offers, bids].map((side) => side.reduce((sum, o) => sum + o.amount, 0))
  );

  const x = (tick: number) => ((tick - MIN) / (MAX - MIN)) * W;
  const y = (amount: number) => H - (amount / total) * (H - 16);
  const steps = Array.from({ length: (MAX - MIN) / 5 + 1 }, (_, index) => MIN + index * 5);
  const curve = (value: (tick: number) => number) =>
    steps.reduce(
      (path, tick, index) =>
        index === 0 ? `M${x(tick)} ${y(value(tick))}` : `${path}H${x(tick)}V${y(value(tick))}`,
      ""
    );
  const demand = (tick: number) =>
    bids.reduce((sum, o) => (o.tick >= tick ? sum + o.amount : sum), 0);
  const supply = (tick: number) =>
    offers.reduce((sum, o) => (o.tick <= tick ? sum + o.amount : sum), 0);

  function move(index: number, tick: number) {
    setParties((current) => current.map((party, i) => (i === index ? { ...party, tick } : party)));
  }

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col">
        {(["borrow", "lend"] as const).map((side) => (
          <fieldset key={side} className="border-t border-rule pt-5 pb-6">
            <legend className="mono-87 mb-4 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
              {side === "borrow"
                ? "Borrowers · the most they will pay"
                : "Lenders · the least they will take"}
            </legend>
            <div className="flex flex-col gap-5">
              {parties.map((party, index) => {
                if (party.side !== side) return null;
                const filled =
                  side === "borrow"
                    ? bidFill(outcome, party.tick, party.amount)
                    : offerFill(outcome, party.tick, party.amount);
                const inputId = `${id}-${index}`;
                return (
                  <div
                    key={party.name}
                    className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_minmax(0,5.5rem)] items-center gap-4"
                  >
                    <label htmlFor={inputId} className="flex flex-col">
                      <span className="font-semibold">{party.name}</span>
                      <span className="tabular text-small text-ink-2">{money(party.amount)}</span>
                    </label>
                    <input
                      id={inputId}
                      type="range"
                      min={MIN}
                      max={MAX}
                      step={5}
                      value={party.tick}
                      onChange={(event) => move(index, Number(event.target.value))}
                      aria-valuetext={pct(party.tick)}
                      className={`range h-11 w-full cursor-pointer ${side === "borrow" ? "range-ink" : "range-cobalt"}`}
                    />
                    <span className="flex flex-col text-right">
                      <span className="stretch-108 tabular font-semibold">{pct(party.tick)}</span>
                      <span
                        className={`tabular text-small ${filled === 0 ? "text-ink-3" : filled < party.amount ? "text-warn" : "text-gain"}`}
                      >
                        {filled === 0
                          ? "Not filled"
                          : filled < party.amount
                            ? `${money(filled)} filled`
                            : "Filled"}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex flex-col gap-6 bg-raised p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
              Clearing rate
            </span>
            <motion.span
              key={outcome.kind === "cleared" ? outcome.rateTick : "none"}
              initial={{ opacity: 0.3, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="stretch-112 tabular text-figure text-link"
              aria-live="polite"
            >
              {outcome.kind === "cleared" ? pct(outcome.rateTick) : "No match"}
            </motion.span>
          </div>
          <div className="flex flex-col gap-1 text-right">
            <span className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
              Matched
            </span>
            <span className="stretch-108 tabular text-h3">{money(outcome.matched)} USDC</span>
          </div>
        </div>
        <svg
          viewBox={`-8 -8 ${W + 16} ${H + 40}`}
          className="w-full"
          role="img"
          aria-label="Demand and supply across rates, with the clearing rate"
        >
          <line x1="0" y1={H} x2={W} y2={H} className="stroke-rule-strong" strokeWidth="1.5" />
          {[400, 450, 500, 550].map((tick) => (
            <g key={tick}>
              <line
                x1={x(tick)}
                y1="0"
                x2={x(tick)}
                y2={H}
                className="stroke-rule"
                strokeWidth="1"
              />
              <text
                x={x(tick)}
                y={H + 22}
                textAnchor="middle"
                className="fill-ink-2 font-mono text-[12px]"
              >
                {pct(tick)}
              </text>
            </g>
          ))}
          <path d={curve(demand)} fill="none" className="stroke-ink" strokeWidth="3" />
          <path d={curve(supply)} fill="none" className="stroke-cobalt" strokeWidth="3" />
          {outcome.kind === "cleared" ? (
            <g>
              <line
                x1={x(outcome.rateTick)}
                y1="0"
                x2={x(outcome.rateTick)}
                y2={H}
                className="stroke-cobalt"
                strokeWidth="2"
                strokeDasharray="6 5"
              />
              <rect
                x={x(outcome.rateTick) - 7}
                y={y(outcome.matched) - 7}
                width="14"
                height="14"
                className="fill-cobalt"
              />
            </g>
          ) : null}
        </svg>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-small text-ink-2">
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-5 bg-ink" aria-hidden="true" />
            Borrowers willing at each rate
          </span>
          <span className="flex items-center gap-2">
            <span className="h-[3px] w-5 bg-cobalt" aria-hidden="true" />
            Lenders willing at each rate
          </span>
        </div>
        <p className="text-small text-ink-2">
          Uses the same rule as the auction contract: match the most volume, then take the midpoint
          of the rate of the last lender and the last borrower. Orders at the margin share it pro
          rata. Example amounts.
        </p>
      </div>
    </div>
  );
}
