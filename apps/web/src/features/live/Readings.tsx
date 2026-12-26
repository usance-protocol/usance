import type { ReactNode } from "react";
import { AssetMark } from "@/features/market";
import { TESTNET } from "@/config/testnet";
import { explorerContractUrl, formatInteger, shortAddress } from "@/lib/format";
import { getReadings } from "./getReadings";
import { breakerState } from "@/lib/saleBreaker";
import { delayText, priceText } from "./describe";
import type { LiveReadings, PriceState } from "./types";

const REFUSAL: Record<string, string> = {
  Unavailable: "No fresh price",
  Deviated: "Sources disagree",
  Paused: "Pricing paused",
};

function Tag({ tone, children }: { tone: "good" | "warn" | "bad" | "plain"; children: ReactNode }) {
  const colour = {
    good: "border-gain text-gain",
    warn: "border-warn text-warn",
    bad: "border-loss text-loss",
    plain: "border-rule-strong text-ink-2",
  }[tone];
  return (
    <span
      className={`mono-87 inline-flex w-fit border px-2 py-0.5 font-mono text-label tracking-[0.08em] whitespace-nowrap uppercase ${colour}`}
    >
      {children}
    </span>
  );
}

function Vital({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <div className="flex flex-col gap-3 bg-raised p-6">
      <dt className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
        {label}
      </dt>
      <dd className="text-[1.75rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
        {value}
      </dd>
      <dd className="text-small text-ink-2">{detail}</dd>
    </div>
  );
}

function priceTag(row: PriceState) {
  if (row.paused) return <Tag tone="bad">Paused</Tag>;
  if (row.price !== null) return <Tag tone="good">Priced</Tag>;
  return <Tag tone="warn">{REFUSAL[row.refusal ?? ""] ?? "No price"}</Tag>;
}

function Heading({ id, title, note }: { id: string; title: string; note: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 id={id} className="stretch-108 text-h2">
        {title}
      </h2>
      <p className="max-w-[30rem] text-small text-ink-2">{note}</p>
    </div>
  );
}

function ReadingsView({ now }: { now: LiveReadings }) {
  const breaker = breakerState(now.saleBreaker);
  return (
    <div className="flex flex-col gap-20">
      <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-5">
        <Vital
          label="Latest ledger"
          value={<span className="tabular">{formatInteger(now.latestLedger)}</span>}
          detail="Stellar Testnet, read as this page loaded"
        />
        <Vital
          label="Auctions"
          value={
            <span className={now.auctionsPaused ? "text-loss" : "text-gain"}>
              {now.auctionsPaused ? "Paused" : "Open"}
            </span>
          }
          detail={
            now.auctionsPaused
              ? "The guardian has paused new orders and auctions."
              : "New orders and auctions are allowed."
          }
        />
        <Vital
          label="Lend vault"
          value={
            <span className={now.vaultPaused ? "text-loss" : "text-gain"}>
              {now.vaultPaused ? "Paused" : "Open"}
            </span>
          }
          detail={
            now.vaultPaused
              ? "New deposits and offers are paused. Withdrawals never are."
              : "Deposits and queued offers are allowed."
          }
        />
        <Vital label="Collateral sales" value={breaker.label} detail={breaker.detail} />
        <Vital
          label="Change delay"
          value={<span className="tabular">{formatInteger(now.delayLedgers)} ledgers</span>}
          detail={`${delayText(now.delayLedgers)}, set in the timelock`}
        />
      </dl>

      <section aria-labelledby="prices-heading" className="flex flex-col gap-6">
        <Heading
          id="prices-heading"
          title="Tokens and prices"
          note="Each collateral's value in USDC from the oracle guard, read as this page loaded. Testnet tokens have no value."
        />
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-rule-strong text-small text-ink-2">
              <th scope="col" className="py-3 pr-4 font-semibold">
                Collateral
              </th>
              <th scope="col" className="py-3 pr-4 font-semibold">
                Price in USDC
              </th>
              <th scope="col" className="py-3 pr-4 font-semibold max-md:hidden">
                Limit
              </th>
              <th scope="col" className="py-3 pr-4 font-semibold max-md:hidden">
                Sources
              </th>
              <th scope="col" className="py-3 font-semibold max-sm:hidden">
                State
              </th>
            </tr>
          </thead>
          <tbody>
            {now.prices.map((row) => (
              <tr key={row.id} className="border-b border-rule">
                <th scope="row" className="py-4 pr-4 font-normal">
                  <span className="flex items-center gap-3">
                    <AssetMark code={row.code} size={28} />
                    <span className="flex flex-col">
                      <span className="font-semibold">{row.code}</span>
                      <a
                        href={explorerContractUrl("testnet", row.id)}
                        className="mono-87 w-fit font-mono text-[11px] text-link underline-offset-4 hover:underline"
                      >
                        {shortAddress(row.id)}
                        <span className="sr-only">, {row.code} in the block explorer</span>
                      </a>
                      <span className="text-small text-ink-2">
                        {row.standIn ? "Testnet stand-in" : "Issuer's Testnet token"}
                      </span>
                    </span>
                  </span>
                </th>
                <td className="py-4 pr-4">
                  <span className="flex flex-col gap-1.5">
                    <span className="tabular text-[1.125rem] font-semibold">
                      {row.price === null ? "None" : priceText(row.price)}
                    </span>
                    <span className="sm:hidden">{priceTag(row)}</span>
                  </span>
                </td>
                <td className="py-4 pr-4 text-ink-2 max-md:hidden">
                  {row.limit === "Cap"
                    ? "Ceiling, for a market price"
                    : row.limit === "Band"
                      ? "Band, for a published value"
                      : "Not set"}
                </td>
                <td className="tabular py-4 pr-4 text-ink-2 max-md:hidden">
                  {row.sources} {row.sources === 1 ? "source" : "sources"}, {row.quorum} needed
                </td>
                <td className="py-4 max-sm:hidden">{priceTag(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-small text-ink-2">
          Loans are made in Blend&apos;s Testnet USDC,{" "}
          <a
            href={explorerContractUrl("testnet", TESTNET.usdc)}
            className="mono-87 font-mono text-[12px] text-link underline-offset-4 hover:underline"
          >
            {shortAddress(TESTNET.usdc)}
          </a>
          .
        </p>
      </section>
    </div>
  );
}

export function ReadingsSkeleton() {
  return (
    <div className="flex flex-col gap-20" aria-busy="true" aria-label="Reading Testnet">
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="flex flex-col gap-3 bg-raised p-6">
            <span className="block h-3 w-24 bg-sunken" />
            <span className="block h-7 w-32 bg-sunken" />
            <span className="block h-3 w-40 bg-sunken" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {[0, 1, 2, 3].map((index) => (
          <span key={index} className="block h-16 w-full bg-sunken" />
        ))}
      </div>
    </div>
  );
}

export async function Readings() {
  return <ReadingsView now={await getReadings()} />;
}
