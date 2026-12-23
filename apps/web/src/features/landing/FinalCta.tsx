"use client";

import { Container } from "@/components/ui/Container";
import { CutLink } from "@/components/ui/CutLink";
import { percent, type TenorRate } from "@/features/market";
import { SplitHeading } from "@/features/motion";
import { repayment, usdc } from "./repay";
import { useInView } from "./useInView";

const PRINCIPAL = BigInt(1000000);

function Ticket({ tenor }: { tenor: TenorRate }) {
  const rows = [
    { label: "Borrow", value: `${usdc(PRINCIPAL)} USDC` },
    { label: "Rate, fixed", value: percent(tenor.rateBp) },
    { label: "Term", value: `${tenor.termDays} days` },
    {
      label: `Repay on day ${tenor.termDays}`,
      value: `${usdc(repayment(PRINCIPAL, tenor.rateBp, tenor.termDays))} USDC`,
    },
  ];
  return (
    <div className="relative w-full max-w-[26rem] justify-self-end border border-rule bg-raised shadow-[0_48px_96px_-56px_rgb(0_0_0/0.45)]">
      <div className="flex items-center justify-between border-b border-dashed border-rule-strong/60 px-6 py-5">
        <svg viewBox="0 0 48 48" className="size-8 text-ink" aria-hidden="true">
          <path d="M0 0H48V48H0V21H33V15H0Z" fill="currentColor" />
          <rect x="33" y="15" width="6" height="6" fill="var(--color-cobalt)" />
        </svg>
        <span className="mono-87 mr-16 font-mono text-[11px] tracking-[0.12em] text-ink-3 uppercase">
          Example
        </span>
      </div>
      <dl className="flex flex-col px-6 py-2">
        {rows.map((row, index) => (
          <div
            key={row.label}
            className={`flex items-baseline justify-between gap-4 py-3.5 ${index < rows.length - 1 ? "border-b border-rule" : ""}`}
          >
            <dt className="text-small text-ink-2">{row.label}</dt>
            <dd
              className={`tabular ${index === rows.length - 1 ? "text-[1.375rem] font-[480] tracking-[-0.02em] [font-stretch:112%]" : "font-semibold"}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between border-t border-dashed border-rule-strong/60 px-6 py-4 text-small text-ink-3">
        <span>Same rate for every lender and borrower matched</span>
      </div>
      <span className="cta-stamp absolute -top-6 -right-2 sm:-right-6 grid size-[4.5rem] place-items-center bg-cobalt text-[0.8125rem] font-semibold tracking-[0.06em] text-white uppercase">
        Fixed
      </span>
    </div>
  );
}

export function FinalCta({ tenor }: { tenor: TenorRate }) {
  const { ref, seen } = useInView<HTMLElement>(0.25);
  return (
    <section
      ref={ref}
      data-seen={seen}
      aria-labelledby="final-heading"
      className="overflow-hidden border-t border-rule bg-ground"
    >
      <Container className="flex flex-col gap-16 py-[clamp(6rem,12vw,10rem)]">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div className="flex flex-col gap-8">
            <SplitHeading
              id="final-heading"
              className="display-1 text-[clamp(2.6rem,5vw,4.75rem)]"
              lines
              parts={[
                { text: "Set your rate.", line: 0 },
                { text: "Know your", line: 1 },
                { text: "term.", line: 1, muted: true },
              ]}
              mutedClassName="text-link"
            />
            <p className="max-w-[28rem] text-[1.125rem] leading-[1.6] text-ink-2">
              Borrow or lend USDC at one fair rate, fixed from the day the auction ends to the day
              the loan does.
            </p>
            <div className="flex flex-wrap gap-3">
              <CutLink href="/desk">Launch app</CutLink>
              <CutLink href="/desk/testnet" tone="outline" arrow={false}>
                Try it on Testnet
              </CutLink>
            </div>
          </div>
          <Ticket tenor={tenor} />
        </div>

        <div aria-hidden="true" className="flex flex-col gap-3">
          <div className="relative h-3">
            <div className="absolute inset-0 bg-sunken" />
            <div className="cta-term absolute inset-y-0 left-0 w-[calc(100%-0.75rem)] origin-left bg-ink" />
            {[7, 30].map((day) => (
              <span
                key={day}
                className="absolute inset-y-0 w-px bg-ground"
                style={{ left: `${(day / 90) * 100}%` }}
              />
            ))}
            <span className="cta-end absolute top-1/2 right-0 size-6 -translate-y-1/2 bg-cobalt" />
          </div>
          <div className="relative h-4 text-[0.75rem] text-ink-3">
            <span className="absolute left-0">Day 0 · rate set</span>
            {[30].map((day) => (
              <span
                key={day}
                className="absolute -translate-x-1/2 max-sm:hidden"
                style={{ left: `${(day / 90) * 100}%` }}
              >
                Day {day}
              </span>
            ))}
            <span className="absolute right-0">Day 90 · repaid</span>
          </div>
        </div>
      </Container>
    </section>
  );
}
