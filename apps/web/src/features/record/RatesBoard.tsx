import { connection } from "next/server";
import { AssetMark } from "@/features/market";
import Link from "next/link";
import { fixedPoint, utcDay } from "@/lib/format";
import { ruleText } from "./describe";
import { getRates } from "./getRecord";
import { Freshness, HistoryUnavailable } from "./HistoryState";
import { Empty, Heading, rate, SkeletonRows, SkeletonVitals, TextLink } from "./parts";
import type { RateBook, TenorRecord } from "./types";

const USDC_DECIMALS = 7;

function TenorCard({ tenor, rule }: { tenor: TenorRecord; rule: string }) {
  const latest = tenor.records[0];
  return (
    <article className="flex flex-col gap-6 bg-raised p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[1.25rem] font-semibold">{tenor.termDays} days</h3>
        <Link
          href={`/rates/${tenor.termDays}`}
          className="text-small font-medium text-link underline-offset-4 hover:underline"
        >
          History<span className="sr-only"> of the {tenor.termDays}-day rate</span>
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        <p className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
          Term rate
        </p>
        <p className="tabular text-[2.75rem] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
          {tenor.published ? rate(tenor.published.rateBp) : "Not yet"}
        </p>
        <p className="text-small text-ink-2">
          {tenor.published
            ? `From ${tenor.published.auctions} auctions and ${fixedPoint(tenor.published.volume, USDC_DECIMALS, 0)} USDC matched`
            : `Not enough cleared auctions yet. ${rule}`}
        </p>
      </div>
      <p className="border-t border-rule pt-4 text-small text-ink-2">
        {latest
          ? `Last cleared at ${rate(latest.rateBp)} on ${utcDay(latest.revealEnd)}, auction ${latest.auctionId}.`
          : "No auction at this length has cleared yet."}
      </p>
    </article>
  );
}

function Board({ book }: { book: RateBook }) {
  const { tenors } = book;
  const rule = ruleText(book.rule);
  const cleared = tenors.reduce((sum, tenor) => sum + tenor.records.length, 0);
  return (
    <div className="flex flex-col gap-20">
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
        {tenors.map((tenor) => (
          <TenorCard key={tenor.termDays} tenor={tenor} rule={rule} />
        ))}
      </div>
      <section aria-labelledby="recent-heading" className="flex flex-col gap-6">
        <Heading
          id="recent-heading"
          title="Every cleared rate"
          note="Newest first, across the three listed loan lengths. Rates are a year, on a 360-day count."
        />
        {cleared === 0 ? (
          <Empty title="No auction at a listed length has cleared yet.">
            The first rates appear here when an auction for 7, 28 or 91 days clears. Open auctions
            are on the <TextLink href="/auctions">auctions page</TextLink>.
          </Empty>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-rule-strong text-small text-ink-2">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Auction
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Length
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold">
                  Rate
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold max-sm:hidden">
                  Matched
                </th>
                <th scope="col" className="py-3 font-semibold max-md:hidden">
                  Cleared
                </th>
              </tr>
            </thead>
            <tbody>
              {tenors
                .flatMap((tenor) =>
                  tenor.records.map((record) => ({ ...record, termDays: tenor.termDays }))
                )
                .sort((a, b) => b.auctionId - a.auctionId)
                .map((record) => (
                  <tr key={record.auctionId} className="border-b border-rule">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <span className="flex items-center gap-3">
                        <AssetMark code={record.collateral} size={28} />
                        <TextLink href={`/auctions/${record.auctionId}`}>
                          {record.collateral} auction {record.auctionId}
                        </TextLink>
                      </span>
                    </th>
                    <td className="py-4 pr-4">{record.termDays} days</td>
                    <td className="tabular py-4 pr-4 text-right font-semibold">
                      {rate(record.rateBp)}
                    </td>
                    <td className="tabular py-4 pr-4 text-right max-sm:hidden">
                      {fixedPoint(record.matched, USDC_DECIMALS, 2)} USDC
                    </td>
                    <td className="py-4 text-small text-ink-2 max-md:hidden">
                      {utcDay(record.revealEnd)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <Freshness currentTo={book.currentTo} every={null} failing={false} />
      </section>
    </div>
  );
}

export function RatesBoardSkeleton() {
  return (
    <div className="flex flex-col gap-20" aria-busy="true" aria-label="Reading rates from Testnet">
      <SkeletonVitals count={3} />
      <SkeletonRows rows={4} />
    </div>
  );
}

export async function RatesBoard() {
  await connection();
  let book: RateBook;
  try {
    book = await getRates();
  } catch (error) {
    console.error("the rates could not be read", error);
    return <HistoryUnavailable what="The rates" />;
  }
  return <Board book={book} />;
}
