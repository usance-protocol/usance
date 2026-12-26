import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { TESTNET } from "@/config/testnet";
import {
  Countdown,
  emptyTenors,
  latestRate,
  MarketUnavailable,
  percent,
  rateChange,
  Sparkline,
  usdcUnits,
} from "@/features/market";
import { getMarket } from "@/features/market/server";

export const metadata: Metadata = { title: "Desk" };

export default async function DeskHome() {
  const result = await getMarket();
  const tenors = result.ok ? result.market.tenors : emptyTenors(TESTNET.terms);
  const recent = result.ok ? result.market.recent : [];
  const next = result.ok ? result.market.next : null;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      {result.ok ? null : <MarketUnavailable />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-[2rem] font-[480] tracking-[-0.03em] [font-stretch:112%]">Markets</h1>
          <p className="text-ink-2">
            Public data, readable by anyone. Connect a wallet to borrow or lend.
          </p>
        </div>
      </div>

      <section
        aria-label="Rates by loan length"
        data-tour="rates"
        className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4"
      >
        {tenors.map((tenor) => {
          const rate = latestRate(tenor);
          const change = rateChange(tenor);
          return (
            <div key={tenor.termDays} className="flex flex-col gap-4 bg-raised p-5">
              <span className="text-small text-ink-2">{tenor.termDays}-day fixed rate</span>
              <span className="tabular text-[2rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
                {rate === null ? "None yet" : percent(rate)}
              </span>
              <div className="flex items-end justify-between gap-3">
                <span
                  className={`text-small ${change === null ? "text-ink-2" : change >= 0 ? "text-gain" : "text-loss"}`}
                >
                  {change === null
                    ? rate === null
                      ? "Set by the first auction"
                      : "From the latest auction"
                    : `${change >= 0 ? "+" : ""}${change} bp since the auction before`}
                </span>
                <Sparkline history={tenor.history.map((point) => point.rateBp)} />
              </div>
            </div>
          );
        })}
        <div data-tour="next-auction" className="flex flex-col gap-4 bg-ink p-5 text-ground">
          <span className="text-small opacity-70">
            {next === null ? "Next auction" : `Next ${next.termDays}-day auction opens in`}
          </span>
          <span className="text-[2rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
            {next === null ? "None scheduled" : <Countdown opensAt={next.opensAt} />}
          </span>
          <span className="text-small opacity-70">
            {next === null
              ? "Calendars open new auctions on a schedule"
              : `${next.collateral} / USDC`}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="recent-heading"
          data-tour="recent"
          className="border border-rule bg-raised"
        >
          <h2 id="recent-heading" className="border-b border-rule px-5 py-4 font-semibold">
            Recent auctions
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-[0.9375rem]">
              <thead className="text-small text-ink-2">
                <tr className="border-b border-rule">
                  <th scope="col" className="px-5 py-3 font-medium">
                    Auction
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Length
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Rate
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">
                    Matched
                  </th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-ink-2">
                      No auction has cleared on this deployment yet.
                    </td>
                  </tr>
                ) : null}
                {recent.map((auction) => (
                  <tr key={auction.id} className="border-b border-rule last:border-b-0">
                    <td className="px-5 py-3.5">
                      <span className="font-semibold">#{auction.id}</span>{" "}
                      <span className="text-ink-2">{auction.collateral} / USDC</span>
                    </td>
                    <td className="px-5 py-3.5">{auction.termDays} days</td>
                    <td className="tabular px-5 py-3.5">{percent(auction.rateBp)}</td>
                    <td className="tabular px-5 py-3.5 text-right">{usdcUnits(auction.matched)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          aria-labelledby="yours-heading"
          data-tour="positions"
          className="flex flex-col gap-5 border border-dashed border-rule-strong/60 p-6"
        >
          <span className="grid size-11 place-items-center bg-sunken text-ink-2">
            <Lock
              className="size-5"
              strokeLinecap="square"
              strokeLinejoin="miter"
              strokeWidth={1.75}
            />
          </span>
          <h2 id="yours-heading" className="text-[1.25rem] font-semibold">
            Your loans and deposits
          </h2>
          <p className="text-ink-2">
            Connect a wallet to see what you have borrowed or lent, what you owe, and what you will
            get back.
          </p>
          <Link href="/desk/testnet" className="mt-auto text-small font-semibold text-link">
            First time on Testnet? Get free test funds →
          </Link>
        </section>
      </div>
    </div>
  );
}
