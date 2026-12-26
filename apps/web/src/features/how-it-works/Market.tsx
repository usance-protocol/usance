import type { ReactNode } from "react";
import { Section } from "@/components/ui/Section";
import { AssetMark } from "@/features/market";

const COLLATERAL = ["CETES", "tUSDY", "tBENJI", "tUSDM1"];

const DAY = [
  {
    tag: "Commit",
    hours: "20 hours",
    title: "Bidding",
    body: "Borrowers and lenders send an amount and a sealed rate. Funds are locked in the contract.",
  },
  {
    tag: "Reveal",
    hours: "4 hours",
    title: "Opening",
    body: "Each sealed rate is opened and checked against its fingerprint.",
  },
  {
    tag: "Clear",
    hours: "Then",
    title: "Clearing and settling",
    body: "Any account can clear the auction and settle each order. No operator has to act.",
  },
];

const CALENDAR = [
  { term: "7 days", every: "Every day" },
  { term: "28 days", every: "Every week" },
  { term: "91 days", every: "Every week" },
];

function Part({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 bg-raised p-6 sm:p-7">
      <span className="mono-87 font-mono text-[11px] tracking-[0.12em] text-ink-2">{n}</span>
      <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{title}</h3>
      {children}
    </div>
  );
}

export function Market() {
  return (
    <Section
      id="market"
      label="01 · The market"
      title="Three parts to every market."
      lead="Every auction belongs to one market: the cash that is lent, the token pledged against it, and how long the loan runs. The market also fixes the rate cap, the margins and the fee."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
        <Part n="Cash" title="USDC is lent">
          <div className="flex items-center gap-3">
            <AssetMark code="USDC" size={32} />
            <p className="text-ink-2">Lenders put in USDC and borrowers receive USDC.</p>
          </div>
        </Part>
        <Part n="Collateral" title="A tokenized bond or fund is pledged">
          <div className="flex items-center gap-3">
            <span className="flex shrink-0 gap-1.5">
              {COLLATERAL.map((code) => (
                <AssetMark key={code} code={code} size={28} />
              ))}
            </span>
            <p className="text-ink-2">CETES and three Testnet stand-ins.</p>
          </div>
        </Part>
        <Part n="Term" title="The loan runs a fixed time">
          <p className="tabular text-[1.75rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
            7 · 28 · 91 days
          </p>
        </Part>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <figure className="flex flex-col gap-5">
          <figcaption className="flex flex-col gap-1">
            <span className="text-[1.125rem] font-semibold">One auction, one day</span>
            <span className="text-ink-2">
              The windows on Testnet. Each step is allowed only in its own window.
            </span>
          </figcaption>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className="grid h-3 grid-cols-[20fr_4fr]">
              <span className="bg-ink" />
              <span className="border-l-2 border-ground bg-accent" />
            </div>
            <div className="mono-87 tabular grid grid-cols-[20fr_4fr] font-mono text-[11px] text-ink-2">
              <span className="flex justify-between">
                <span>0 h</span>
                <span>20 h</span>
              </span>
              <span className="text-right">24 h</span>
            </div>
          </div>
          <ol className="grid grid-cols-1 border border-rule sm:grid-cols-3">
            {DAY.map((part) => (
              <li
                key={part.tag}
                className="flex flex-col gap-3 border-rule bg-raised p-5 max-sm:border-b sm:border-r sm:last:border-r-0"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="mono-87 border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] uppercase">
                    {part.tag}
                  </span>
                  <span className="mono-87 tabular font-mono text-[11px] text-ink-2">
                    {part.hours}
                  </span>
                </span>
                <span className="font-semibold">{part.title}</span>
                <span className="text-[0.9375rem] leading-relaxed text-ink-2">{part.body}</span>
              </li>
            ))}
          </ol>
        </figure>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <span className="text-[1.125rem] font-semibold">How often</span>
            <span className="text-ink-2">Auctions repeat on a public calendar.</span>
          </div>
          <dl className="flex flex-col border-t border-rule">
            {CALENDAR.map((row) => (
              <div
                key={row.term}
                className="flex items-baseline justify-between gap-4 border-b border-rule py-4"
              >
                <dt className="tabular font-semibold">{row.term}</dt>
                <dd className="text-ink-2">{row.every}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">
            Cash waiting for an auction can sit in the lend vault, earning Blend&apos;s rate until
            an order is placed.
          </p>
        </div>
      </div>
    </Section>
  );
}
