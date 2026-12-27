"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import {
  AssetMark,
  latestRate,
  percent,
  USDC,
  type ListedMarket,
  type TenorRate,
} from "@/features/market";
import { usdc } from "./repay";
import { useLoanQuote, type Side } from "./useLoanQuote";
import { ButtonLink } from "@/components/ui/Button";

const COPY: Record<Side, { title: string; body: string; points: string[] }> = {
  borrow: {
    title: "Know your cost on day zero.",
    body: "Put up tokenized government bonds or funds as security, say the most you will pay, and receive USDC at the auction rate. What you repay is fixed the moment the auction ends.",
    points: [
      "One rate for every borrower matched, never above your limit",
      "No rate changes and no early calls while your security covers the loan",
      "Repay by 24 hours after maturity and your collateral comes back",
    ],
  },
  lend: {
    title: "Know your return on day zero.",
    body: "Lend USDC at the least you will take. If you are matched you get a receipt token that pays back your loan plus interest once the repayment window after maturity closes.",
    points: [
      "One rate for every lender matched, never below your limit",
      "Cash waiting in the lend vault earns Blend's rate until your order is placed",
      "Your receipt is a standard token you can hold or move",
    ],
  },
};

const PRESETS = [BigInt(100_000), BigInt(1_000_000), BigInt(10_000_000)];
const short = (value: bigint) =>
  new Intl.NumberFormat("en-US", { notation: "compact" }).format(Number(value));
const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <span className="text-small text-ink-2">{label}</span>
      <span
        className={`tabular text-right ${strong ? "text-[1.375rem] font-[480] tracking-[-0.02em] [font-stretch:112%]" : "font-semibold"}`}
      >
        {value}
      </span>
    </div>
  );
}

export function Sides({ tenors, markets }: { tenors: TenorRate[]; markets: ListedMarket[] }) {
  const quote = useLoanQuote(tenors, markets);
  const copy = COPY[quote.side];
  const borrow = quote.side === "borrow";
  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-16">
      <div key={quote.side} className="fade-up flex min-w-0 flex-col gap-6 lg:sticky lg:top-28">
        <h3 className="text-[clamp(1.75rem,2.6vw,2.25rem)] leading-tight font-[480] tracking-[-0.025em] [font-stretch:110%]">
          {copy.title}
        </h3>
        <p className="max-w-[30rem] text-[1.0625rem] leading-[1.65] text-ink-2">{copy.body}</p>
        <ul className="flex flex-col border-t border-rule">
          {copy.points.map((point) => (
            <li key={point} className="flex items-start gap-3 border-b border-rule py-4">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center bg-ink text-ground">
                <Check className="size-3" strokeWidth={2.5} {...icon} />
              </span>
              <span className="text-[0.9375rem]">{point}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0 border border-rule bg-raised shadow-[0_40px_80px_-48px_rgb(0_0_0/0.35)]">
        <div
          role="tablist"
          aria-label="Borrow or lend"
          className="grid grid-cols-2 border-b border-rule"
        >
          {(["borrow", "lend"] as const).map((side) => (
            <button
              key={side}
              type="button"
              role="tab"
              aria-selected={quote.side === side}
              onClick={() => quote.setSide(side)}
              className={`relative h-14 text-[0.9375rem] font-semibold capitalize transition-colors ${quote.side === side ? "bg-ground text-ink" : "text-ink-2 hover:text-ink"}`}
            >
              {side}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 h-[3px] bg-cobalt transition-opacity ${quote.side === side ? "opacity-100" : "opacity-0"}`}
              />
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-6 p-6">
          <label className="flex flex-col gap-2.5">
            <span className="text-small text-ink-2">{borrow ? "You borrow" : "You lend"}</span>
            <span className="flex items-center gap-3 border border-rule-strong/60 bg-ground px-4 focus-within:border-cobalt">
              <input
                inputMode="numeric"
                value={quote.amountText}
                onChange={(event) => quote.setAmount(event.target.value)}
                aria-label={borrow ? "Amount to borrow in USDC" : "Amount to lend in USDC"}
                className="tabular h-14 min-w-0 flex-1 bg-transparent text-[1.5rem] font-[480] tracking-[-0.02em] outline-none [font-stretch:112%]"
              />
              <span className="flex items-center gap-2 font-semibold">
                <Image src={USDC.logo} alt="" width={22} height={22} className="size-[22px]" />
                USDC
              </span>
            </span>
            <span className="flex gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.toString()}
                  type="button"
                  onClick={() => quote.setAmount(preset.toString())}
                  className={`h-8 px-3 text-small font-medium transition-colors ${quote.amount === preset ? "bg-ink text-ground" : "border border-rule text-ink-2 hover:border-ink/40 hover:text-ink"}`}
                >
                  {short(preset)}
                </button>
              ))}
            </span>
          </label>

          {borrow && quote.codes.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <span className="text-small text-ink-2">Against</span>
              <div role="radiogroup" aria-label="Collateral" className="flex flex-wrap gap-1.5">
                {quote.codes.map((item) => {
                  const on = item === quote.code;
                  return (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => quote.setCode(item)}
                      className={`flex min-h-11 items-center gap-2 border py-1.5 pr-3 pl-1.5 text-small font-semibold transition-colors ${on ? "border-ink bg-ink text-ground" : "border-rule hover:border-ink/40"}`}
                    >
                      <AssetMark code={item} size={28} />
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <span className="text-small text-ink-2">For</span>
            <div role="radiogroup" aria-label="Loan length" className="grid grid-cols-3 gap-1.5">
              {tenors.map((tenor, index) => {
                const on = quote.tenorIndex === index;
                return (
                  <button
                    key={tenor.termDays}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => quote.setTenorIndex(index)}
                    className={`flex flex-col items-start gap-1 border px-3 py-2.5 text-left transition-colors ${on ? "border-ink bg-ink text-ground" : "border-rule hover:border-ink/40"}`}
                  >
                    <span className="text-small font-semibold">{tenor.termDays} days</span>
                    <span className={`tabular text-small ${on ? "opacity-75" : "text-ink-2"}`}>
                      {(() => {
                        const rate = latestRate(tenor);
                        return rate === null ? "None yet" : percent(rate);
                      })()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col divide-y divide-rule border-y border-rule">
            <Row
              label={quote.isExample ? "Example rate" : "Latest auction rate"}
              value={percent(quote.rateBp)}
            />
            {borrow ? (
              <>
                <Row
                  label={`Fee, ${(quote.feeBps / 100).toFixed(2)} % a year, taken at the start`}
                  value={`${usdc(quote.fee)} USDC`}
                />
                <Row label="You receive" value={`${usdc(quote.received)} USDC`} />
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <span className="text-small text-ink-2">
                    Security to post, in {quote.code ?? "collateral"} value
                  </span>
                  <span className="flex items-center gap-2 font-semibold">
                    {quote.code === null ? null : <AssetMark code={quote.code} size={18} />}
                    <span className="tabular">{usdc(quote.collateral)} USDC</span>
                  </span>
                </div>
              </>
            ) : (
              <Row label="Interest you earn" value={`${usdc(quote.interest)} USDC`} />
            )}
            <Row
              label={
                borrow ? `You repay on day ${quote.days}` : `You get back on day ${quote.days}`
              }
              value={`${usdc(quote.repay)} USDC`}
              strong
            />
          </div>

          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className="relative h-2 bg-sunken">
              <span
                key={`${quote.side}-${quote.days}`}
                className="term-fill absolute inset-y-0 left-0 w-full origin-left bg-ink"
              />
              <span className="absolute top-1/2 right-0 size-3.5 -translate-y-1/2 bg-cobalt" />
            </div>
            <div className="flex justify-between text-[0.75rem] text-ink-3">
              <span>Day 0 · auction clears</span>
              <span>
                Day {quote.days} · {borrow ? "repay" : "paid back"}
              </span>
            </div>
          </div>

          <ButtonLink href="/desk" arrow full>
            {borrow ? "Bid to borrow on the Desk" : "Bid to lend on the Desk"}
          </ButtonLink>
          <p className="-mt-3 text-center text-[0.75rem] text-ink-3">
            Example at the latest auction rate. Your rate is set by the next auction.
          </p>
        </div>
      </div>
    </div>
  );
}
