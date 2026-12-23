"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  CETES,
  Countdown,
  MARKET_TERMS,
  percent,
  usdc,
  USDC,
  type MarketSnapshot,
  type TenorRate,
} from "@/features/market";
import { RateChart } from "./RateChart";
import { repayment, usdc as usd } from "./repay";

const PRINCIPAL = BigInt(1000000);

const EVERY_HOURS: Record<number, number> = { 7: 2, 30: 4, 90: 6 };
const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Pair() {
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      <Image
        src={CETES.logo}
        alt=""
        width={40}
        height={40}
        className="size-10 border border-rule object-cover"
      />
      <Image
        src={USDC.logo}
        alt=""
        width={40}
        height={40}
        className="-ml-2 size-10 bg-raised p-[3px]"
      />
    </span>
  );
}

function TenorButton({
  tenor,
  active,
  onSelect,
}: {
  tenor: TenorRate;
  active: boolean;
  onSelect: () => void;
}) {
  const up = tenor.changeBp >= 0;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={`relative flex flex-col gap-1.5 border-r border-rule px-5 py-4 text-left transition-colors last:border-r-0 sm:px-6 ${active ? "bg-ground" : "hover:bg-sunken/60"}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 h-[3px] bg-cobalt transition-opacity ${active ? "opacity-100" : "opacity-0"}`}
      />
      <span className="text-small text-ink-2">
        {tenor.termDays}
        <span className="max-sm:hidden">-day loan</span>
        <span className="sm:hidden"> days</span>
      </span>
      <span className="flex flex-col gap-1 whitespace-nowrap sm:flex-row sm:items-baseline sm:gap-2.5">
        <span className="tabular text-[1.5rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
          {percent(tenor.rateBp)}
        </span>
        <span className={`tabular text-small font-medium ${up ? "text-gain" : "text-loss"}`}>
          {up ? "+" : "−"}
          {Math.abs(tenor.changeBp)} bp
        </span>
      </span>
    </button>
  );
}

export function Markets({ market }: { market: MarketSnapshot }) {
  const [index, setIndex] = useState(market.tenors.length - 1);
  const tenor = market.tenors[index];
  const terms = [
    {
      label: "You can borrow up to",
      value: `${(Math.floor(100_000_000 / MARKET_TERMS.initialMarginBps) / 100).toFixed(2)} %`,
      note: "of your collateral's value",
    },
    {
      label: "Sold to repay lenders below",
      value: `${MARKET_TERMS.maintenanceMarginBps / 100} %`,
      note: "collateral cover",
    },
    {
      label: "Borrower fee",
      value: `${(MARKET_TERMS.servicingFeeBps / 100).toFixed(2)} %`,
      note: "a year, taken at the start",
    },
    {
      label: "Bid deposit",
      value: `${(MARKET_TERMS.bondBps / 100).toFixed(1)} %`,
      note: "back at settlement if you reveal",
    },
  ];

  const next = EVERY_HOURS[tenor.termDays] ?? 6;
  return (
    <div className="border border-rule bg-raised">
      <div className="flex flex-col gap-5 border-b border-rule px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Pair />
          <div className="flex flex-col gap-0.5">
            <span className="text-[1.25rem] font-semibold tracking-[-0.01em]">
              Borrow USDC against CETES
            </span>
            <span className="text-small text-ink-2">{CETES.plain}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-small text-ink-2">Matched to date</span>
            <span className="tabular font-semibold">{usdc(market.totals.matchedUsdc)}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-small text-ink-2">Next {tenor.termDays}-day auction</span>
            <span className="font-semibold">
              <Countdown everyHours={next} />
            </span>
          </div>
          <Link
            href="/desk"
            className="group inline-flex h-11 items-center gap-2 bg-ink px-5 text-[0.9375rem] font-semibold text-ground"
          >
            Bid on the Desk
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              {...icon}
            />
          </Link>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Loan length"
        className="grid grid-cols-3 border-b border-rule"
      >
        {market.tenors.map((item, i) => (
          <TenorButton
            key={item.termDays}
            tenor={item}
            active={i === index}
            onSelect={() => setIndex(i)}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 p-6 lg:border-r lg:border-rule">
          <RateChart key={tenor.termDays} tenor={tenor} />
        </div>
        <div className="flex flex-col gap-6 border-t border-rule p-6 lg:border-t-0">
          <span className="text-small font-semibold">Your loan, worked out</span>
          <div className="flex flex-col gap-1">
            <span className="text-small text-ink-2">Borrow</span>
            <span className="tabular text-[1.25rem] font-semibold">1,000,000 USDC</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-small text-ink-2">Fixed for {tenor.termDays} days at</span>
            <span className="tabular text-[1.25rem] font-semibold">{percent(tenor.rateBp)}</span>
          </div>
          <div className="flex flex-col gap-1 border-t border-rule pt-5">
            <span className="text-small text-ink-2">You repay on day {tenor.termDays}</span>
            <span className="tabular text-[1.5rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
              {usd(repayment(PRINCIPAL, tenor.rateBp, tenor.termDays))} USDC
            </span>
          </div>
          <span className="mt-auto text-small text-ink-3">
            Lenders matched in the same auction earn {percent(tenor.rateBp)} on what they lend.
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px border-t border-rule bg-rule lg:grid-cols-4">
        {terms.map((term) => (
          <div key={term.label} className="flex flex-col gap-1 bg-raised px-6 py-5">
            <dt className="text-small text-ink-2">{term.label}</dt>
            <dd className="tabular text-[1.25rem] font-semibold">
              {term.value} <span className="text-small font-normal text-ink-2">{term.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule px-6 py-4 text-small">
        <span className="text-ink-3">More markets open as each asset is listed.</span>
        <a
          href="#assets"
          className="group inline-flex items-center gap-1.5 font-semibold text-link"
        >
          See every asset{" "}
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            {...icon}
          />
        </a>
      </div>
    </div>
  );
}
