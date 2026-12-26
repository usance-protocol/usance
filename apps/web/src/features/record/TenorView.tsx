import { connection } from "next/server";
import { AssetMark } from "@/features/market";
import { fixedPoint, utcDay } from "@/lib/format";
import { ruleText } from "./describe";
import { getRates } from "./getRecord";
import { Freshness, HistoryUnavailable } from "./HistoryState";
import {
  Empty,
  Heading,
  rate,
  SkeletonRows,
  SkeletonVitals,
  TextLink,
  Vital,
  Vitals,
} from "./parts";
import { StepChart } from "./StepChart";
import type { RateBook } from "./types";

const USDC_DECIMALS = 7;

function View({ book, termDays }: { book: RateBook; termDays: number }) {
  const tenor = book.tenors.find((item) => item.termDays === termDays);
  if (tenor === undefined) {
    throw new Error(`the ${termDays}-day rate is not listed`);
  }
  const latest = tenor.records[0];
  const lookbackDays = Math.round(book.rule.lookbackSeconds / 86_400);
  return (
    <div className="flex flex-col gap-20">
      <Vitals columns={3}>
        <Vital
          label="Term rate"
          value={tenor.published ? rate(tenor.published.rateBp) : "Not yet"}
          detail={
            tenor.published
              ? `Volume-weighted median of ${tenor.published.auctions} auctions in the last ${lookbackDays} days`
              : `Not enough cleared auctions yet. ${ruleText(book.rule)}`
          }
        />
        <Vital
          label="Last clearing"
          value={latest ? rate(latest.rateBp) : "None"}
          detail={
            latest
              ? `Auction ${latest.auctionId}, ${utcDay(latest.revealEnd)}`
              : "No auction at this length has cleared yet"
          }
        />
        <Vital
          label="Cleared auctions"
          value={tenor.records.length}
          detail="Every listed market at this length, newest 240 auctions read"
        />
      </Vitals>

      <section aria-labelledby="history-heading" className="flex flex-col gap-8">
        <Heading
          id="history-heading"
          title="History"
          note={
            <>
              Download the same records as{" "}
              <a
                href={`/rates/${termDays}/data.csv`}
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                CSV
              </a>{" "}
              or{" "}
              <a
                href={`/rates/${termDays}/data.json`}
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                JSON
              </a>
              .
            </>
          }
        />
        {tenor.records.length === 0 ? (
          <Empty title={`No ${termDays}-day auction has cleared yet.`}>
            Each cleared auction adds one step here. See which ones are open on the{" "}
            <TextLink href="/auctions">auctions page</TextLink>.
          </Empty>
        ) : (
          <>
            <StepChart records={tenor.records} />
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Every cleared {termDays}-day auction, newest first
              </caption>
              <thead>
                <tr className="border-b border-rule-strong text-small text-ink-2">
                  <th scope="col" className="py-3 pr-4 font-semibold">
                    Auction
                  </th>
                  <th scope="col" className="py-3 pr-4 text-right font-semibold">
                    Rate
                  </th>
                  <th scope="col" className="py-3 pr-4 text-right font-semibold">
                    Matched
                  </th>
                  <th scope="col" className="py-3 font-semibold max-sm:hidden">
                    Cleared
                  </th>
                </tr>
              </thead>
              <tbody>
                {tenor.records.map((record) => (
                  <tr key={record.auctionId} className="border-b border-rule">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <span className="flex items-center gap-3">
                        <AssetMark code={record.collateral} size={28} />
                        <TextLink href={`/auctions/${record.auctionId}`}>
                          {record.collateral} auction {record.auctionId}
                        </TextLink>
                      </span>
                    </th>
                    <td className="tabular py-4 pr-4 text-right font-semibold">
                      {rate(record.rateBp)}
                    </td>
                    <td className="tabular py-4 pr-4 text-right">
                      {fixedPoint(record.matched, USDC_DECIMALS, 2)} USDC
                    </td>
                    <td className="py-4 text-small text-ink-2 max-sm:hidden">
                      {utcDay(record.revealEnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <Freshness currentTo={book.currentTo} every={null} failing={false} />
      </section>
    </div>
  );
}

export function TenorSkeleton() {
  return (
    <div
      className="flex flex-col gap-20"
      aria-busy="true"
      aria-label="Reading the rate from Testnet"
    >
      <SkeletonVitals count={3} />
      <SkeletonRows rows={4} />
    </div>
  );
}

export async function TenorView({ termDays }: { termDays: number }) {
  await connection();
  let book: RateBook;
  try {
    book = await getRates();
  } catch (error) {
    console.error(`the ${termDays}-day rate could not be read`, error);
    return <HistoryUnavailable what="This rate" />;
  }
  return <View book={book} termDays={termDays} />;
}
