"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  AssetMark,
  borrowShare,
  Countdown,
  latestRate,
  percent,
  rateChange,
  saleLine,
  usdcUnits,
  USDC,
  yearlyFee,
  type MarketSnapshot,
  type TenorRate,
} from "@/features/market";
import { RateChart } from "./RateChart";
import { borrowerDebt, usdc as usd } from "./repay";
import { ButtonLink } from "@/components/ui/Button";

const PRINCIPAL = BigInt(1000000);

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Pair({ code }: { code: string }) {
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      <AssetMark code={code} />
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
  const rate = latestRate(tenor);
  const change = rateChange(tenor);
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
        <span
          className={`tabular leading-none font-[480] tracking-[-0.02em] [font-stretch:112%] ${rate === null ? "text-[1.0625rem] sm:text-[1.5rem]" : "text-[1.5rem]"}`}
        >
          {rate === null ? "None yet" : percent(rate)}
        </span>
        {change === null ? null : (
          <span
            className={`tabular text-small font-medium ${change >= 0 ? "text-gain" : "text-loss"}`}
          >
            {change >= 0 ? "+" : "−"}
            {Math.abs(change)} bp
          </span>
        )}
      </span>
    </button>
  );
}

export function Markets({ market }: { market: MarketSnapshot }) {
  const [index, setIndex] = useState(market.tenors.length - 1);
  const codes = [...new Set(market.markets.map((item) => item.code))];
  const [code, setCode] = useState(codes[0] ?? "");
  const tenor = market.tenors[index];
  const listed =
    market.markets.find((item) => item.code === code && item.termDays === tenor?.termDays) ??
    market.markets.find((item) => item.code === code);
  if (tenor === undefined || listed === undefined) {
    return (
      <div className="border border-dashed border-rule-strong/60 p-6 text-ink-2">
        No market is listed on this deployment yet.
      </div>
    );
  }
  const terms = [
    {
      label: "Borrow up to",
      value: borrowShare(listed.initialMarginBps),
      note: "of the collateral's value",
    },
    {
      label: "Sold to repay lenders below",
      value: saleLine(listed.maintenanceMarginBps),
      note: "collateral cover",
    },
    {
      label: "Borrower fee",
      value: yearlyFee(listed.servicingFeeBps),
      note: "a year, taken at the start",
    },
    {
      label: "Bid deposit",
      value: `${(listed.bondBps / 100).toFixed(1)} %`,
      note: "back at settlement if you reveal",
    },
  ];

  const rate = latestRate(tenor);
  return (
    <div className="border border-rule bg-raised">
      <div className="flex flex-col gap-5 border-b border-rule px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Pair code={listed.code} />
          <div className="flex flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-2 text-[1.25rem] font-semibold tracking-[-0.01em]">
              Borrow USDC against {listed.code}
              {listed.paused ? (
                <span className="border border-loss/40 px-1.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] text-loss uppercase">
                  Paused
                </span>
              ) : null}
            </span>
            <span className="text-small text-ink-2">{listed.name}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-small text-ink-2">Matched on this deployment</span>
            <span className="tabular font-semibold">{usdcUnits(market.cleared.matched)}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-small text-ink-2">Next {tenor.termDays}-day auction</span>
            <span className="font-semibold">
              {tenor.next === null ? "None scheduled" : <Countdown opensAt={tenor.next.opensAt} />}
            </span>
          </div>
          <ButtonLink href="/desk" tone="ink" size="md" arrow>
            Bid on the Desk
          </ButtonLink>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label="Collateral"
        className="flex gap-2 overflow-x-auto border-b border-rule px-6 py-4"
      >
        {codes.map((item) => {
          const on = item === code;
          const info = market.markets.find((entry) => entry.code === item);
          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setCode(item)}
              className={`group flex min-h-11 shrink-0 items-center gap-2.5 border py-1.5 pr-3.5 pl-1.5 text-left transition-colors ${on ? "border-ink bg-ink text-ground" : "border-rule bg-raised hover:border-ink/40"}`}
            >
              <AssetMark code={item} size={32} />
              <span className="flex flex-col leading-tight">
                <span className="text-small font-semibold">{item}</span>
                <span className={`text-[11px] ${on ? "opacity-70" : "text-ink-3"}`}>
                  {info?.standIn ? "Testnet stand-in" : "Issuer's Testnet token"}
                </span>
              </span>
            </button>
          );
        })}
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
            <span className="tabular text-[1.25rem] font-semibold">
              {rate === null ? "the next auction's rate" : percent(rate)}
            </span>
          </div>
          {rate === null ? (
            <span className="mt-auto text-small text-ink-3">
              The repayment is worked out here once a {tenor.termDays}-day auction has cleared.
            </span>
          ) : (
            <>
              <div className="flex flex-col gap-1 border-t border-rule pt-5">
                <span className="text-small text-ink-2">You repay on day {tenor.termDays}</span>
                <span className="tabular text-[1.5rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
                  {usd(borrowerDebt(PRINCIPAL, rate, tenor.termDays))} USDC
                </span>
              </div>
              <span className="mt-auto text-small text-ink-3">
                Lenders matched in the same auction earn {percent(rate)} on what they lend.
              </span>
            </>
          )}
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
        <span className="text-ink-3">
          {codes.length * market.tenors.length} markets on Testnet: {codes.length} collaterals, each
          at {market.tenors.map((item) => item.termDays).join(", ")} days.
        </span>
        <Link
          href="/docs/concepts/oracle-guard"
          className="group inline-flex items-center gap-1.5 font-semibold text-link"
        >
          How collateral is priced{" "}
          <ArrowRight
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
            {...icon}
          />
        </Link>
      </div>
    </div>
  );
}
