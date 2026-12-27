"use client";

import { useQuery } from "@tanstack/react-query";
import type { Sale, Series } from "@usance/api-schema";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { fixedPoint, shortAddress, utcTime } from "@/lib/format";
import { breakerState } from "@/lib/saleBreaker";
import { DeskAction } from "./DeskAction";
import { Freshness } from "./HistoryState";
import { salePriceAt } from "./map";
import { amount, Empty, Heading, Tag, TextLink, Vital, Vitals } from "./parts";
import { currentTo, OPEN_SALES_EVERY, salesQuery } from "./queries";
import { useNow } from "./useNow";

const PRICE_DECIMALS = 14;
const USDC = tokenOf(TESTNET.usdc);

function priceNow(sale: Sale, series: Series | undefined, now: number) {
  if (series === undefined || series.params.oracle !== TESTNET.contracts.oracleGuard) return null;
  const rules = series.params.liquidation;
  return salePriceAt(
    { top: BigInt(sale.top), started: Number(sale.started) },
    {
      cutBps: rules.cut_bps,
      step: BigInt(rules.step),
      tail: BigInt(rules.tail),
      cuspBps: rules.cusp_bps,
    },
    now
  );
}

function LoanLink({ seriesId, code }: { seriesId: number; code: string }) {
  return (
    <span className="flex items-center gap-3">
      <AssetMark code={code} size={28} />
      <TextLink href={`/auctions/${seriesId}`}>Auction {seriesId}</TextLink>
    </span>
  );
}

export function SalesLive({ breaker, serverNow }: { breaker: number; serverNow: number }) {
  const now = useNow(serverNow);
  const query = useQuery({ ...salesQuery, refetchInterval: OPEN_SALES_EVERY });
  if (query.data === undefined) return null;
  const { sales, series, cleared, status } = query.data;
  const bySeries = new Map(series.map((item) => [item.id, item]));
  const open = sales.filter((sale) => sale.open);
  const ended = sales.filter((sale) => !sale.open);
  const state = breakerState(breaker);
  const codeOf = (seriesId: number) =>
    tokenOf(bySeries.get(seriesId)?.params.collateral_token ?? "").code;
  return (
    <div className="flex flex-col gap-20">
      <Vitals>
        <Vital label="Sales" value={state.label} detail={state.detail} />
        <Vital
          label="Open now"
          value={open.length}
          detail="Collateral on sale, price falling in steps"
        />
        <Vital label="Ended" value={ended.length} detail="Sold out, or closed with a shortfall" />
        <Vital
          label="Loans watched"
          value={cleared.length}
          detail="Cleared auctions whose loans could be sold"
        />
      </Vitals>

      <section aria-labelledby="open-sales-heading" className="flex flex-col gap-6">
        <Heading
          id="open-sales-heading"
          title="Open sales"
          note="The price starts above the oracle value and steps down until a buyer takes the collateral. Anyone can buy."
        />
        {open.length === 0 ? (
          <Empty title="No collateral is on sale.">
            A sale can start only when a loan&apos;s collateral falls below the level needed to keep
            it open, or when a loan is still unpaid after its repayment window. How a sale works is
            on <TextLink href="/how-it-works#falls">How it works</TextLink>.
          </Empty>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-rule-strong text-small text-ink-2">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Collateral
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold">
                  Price now
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold max-md:hidden">
                  Debt to cover
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold max-lg:hidden">
                  Started
                </th>
                <th scope="col" className="py-3 font-semibold">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {open.map((sale) => {
                const loan = bySeries.get(sale.seriesId);
                const collateral = tokenOf(loan?.params.collateral_token ?? "");
                const price = priceNow(sale, loan, now);
                return (
                  <tr key={`${sale.seriesId}-${sale.saleId}`} className="border-b border-rule">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <span className="flex items-center gap-3">
                        <AssetMark code={collateral.code} size={28} />
                        <span className="flex flex-col">
                          <span className="font-semibold">
                            {amount(BigInt(sale.lot), collateral)}
                          </span>
                          <span className="text-small text-ink-2">
                            <TextLink href={`/auctions/${sale.seriesId}`}>
                              Auction {sale.seriesId}
                            </TextLink>
                            , sale {sale.saleId}, borrower{" "}
                            <TextLink href={`/accounts/${sale.borrower}`}>
                              <span className="mono-87 font-mono text-[12px]">
                                {shortAddress(sale.borrower)}
                              </span>
                            </TextLink>
                          </span>
                        </span>
                      </span>
                    </th>
                    <td className="tabular py-4 pr-4 text-right">
                      {price === null ? (
                        <span className="text-ink-2">Not available</span>
                      ) : (
                        <span className="flex flex-col items-end gap-1">
                          <span className="font-semibold">
                            {fixedPoint(price.value, PRICE_DECIMALS, 4)} USDC
                          </span>
                          {price.needsRestart ? <Tag tone="warn">Needs a restart</Tag> : null}
                        </span>
                      )}
                    </td>
                    <td className="tabular py-4 pr-4 text-right max-md:hidden">
                      {amount(BigInt(sale.target), USDC)}
                    </td>
                    <td className="py-4 pr-4 text-small text-ink-2 max-lg:hidden">
                      {utcTime(Number(sale.started))}
                    </td>
                    <td className="py-4 text-right">
                      <DeskAction
                        href={`/desk/sales/${sale.seriesId}/${sale.saleId}`}
                        label="Buy on the Desk"
                        tone="outline"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="ended-sales-heading" className="flex flex-col gap-6">
        <Heading
          id="ended-sales-heading"
          title="Ended sales"
          note="A surplus goes back to the borrower; a shortfall is shared by the loan's lenders."
        />
        {ended.length === 0 ? (
          <Empty title="No sale has ended yet.">
            Every finished sale is listed here with its outcome.
          </Empty>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-rule-strong text-small text-ink-2">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Loan
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold max-sm:hidden">
                  Borrower
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold max-md:hidden">
                  Started
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Outcome
                </th>
              </tr>
            </thead>
            <tbody>
              {ended.map((sale) => (
                <tr key={`${sale.seriesId}-${sale.saleId}`} className="border-b border-rule">
                  <th scope="row" className="py-4 pr-4 font-normal">
                    <LoanLink seriesId={sale.seriesId} code={codeOf(sale.seriesId)} />
                  </th>
                  <td className="py-4 pr-4 max-sm:hidden">
                    <TextLink href={`/accounts/${sale.borrower}`}>
                      <span className="mono-87 font-mono text-[12px]">
                        {shortAddress(sale.borrower)}
                      </span>
                    </TextLink>
                  </td>
                  <td className="py-4 pr-4 text-small text-ink-2 max-md:hidden">
                    {utcTime(Number(sale.started))}
                  </td>
                  <td className="tabular py-4 text-right">
                    {sale.shortfall !== null && BigInt(sale.shortfall) > BigInt(0) ? (
                      <span className="text-loss">
                        Shortfall {amount(BigInt(sale.shortfall), USDC)}
                      </span>
                    ) : sale.surplus !== null && BigInt(sale.surplus) > BigInt(0) ? (
                      <span>Surplus {amount(BigInt(sale.surplus), USDC)}</span>
                    ) : (
                      <span>Debt covered</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="loans-sales-heading" className="flex flex-col gap-6">
        <Heading
          id="loans-sales-heading"
          title="By loan"
          note="Each cleared auction's loans, and how many of its sales have started."
        />
        {series.length === 0 ? (
          <Empty title="No auction has cleared yet.">
            Loans start when an auction clears; then they are listed here.
          </Empty>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-rule-strong text-small text-ink-2">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Auction
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-semibold">
                  Sales started
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Open now
                </th>
              </tr>
            </thead>
            <tbody>
              {cleared.map((auction) => {
                const loan = bySeries.get(auction.id);
                const code = tokenOf(auction.collateralToken).code;
                return (
                  <tr key={auction.id} className="border-b border-rule">
                    <th scope="row" className="py-4 pr-4 font-normal">
                      <span className="flex items-center gap-3">
                        <AssetMark code={code} size={28} />
                        <TextLink href={`/auctions/${auction.id}`}>
                          {code} {auction.termDays}-day auction {auction.id}
                        </TextLink>
                      </span>
                    </th>
                    <td className="tabular py-4 pr-4 text-right">{loan?.nextSaleId ?? 0}</td>
                    <td className="tabular py-4 text-right">{loan?.openSales ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Freshness
          currentTo={currentTo(status)}
          every="15 seconds"
          failing={query.isRefetchError}
        />
      </section>
    </div>
  );
}
