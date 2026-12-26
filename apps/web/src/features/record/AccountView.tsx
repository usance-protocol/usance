import { connection } from "next/server";
import type { Account, Series } from "@usance/api-schema";
import { TESTNET, tokenOf } from "@/config/testnet";
import { shortAddress } from "@/lib/format";
import { historyApi } from "@/lib/history";
import { Freshness, HistoryUnavailable } from "./HistoryState";
import { amount, Empty, Heading, rate, SkeletonRows, Tag, TextLink } from "./parts";
import { currentTo } from "./queries";

const USDC = tokenOf(TESTNET.usdc);

function Orders({ account }: { account: Account }) {
  if (account.orders.length === 0) {
    return <Empty title="No orders.">This account has not placed an order in any auction.</Empty>;
  }
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-rule-strong text-small text-ink-2">
          <th scope="col" className="py-3 pr-4 font-semibold">
            Auction
          </th>
          <th scope="col" className="py-3 pr-4 font-semibold">
            Side
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold">
            Amount
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold max-sm:hidden">
            Rate
          </th>
          <th scope="col" className="py-3 font-semibold max-sm:hidden">
            State
          </th>
        </tr>
      </thead>
      <tbody>
        {account.orders.map((item) => (
          <tr key={`${item.auctionId}-${item.commitment}`} className="border-b border-rule">
            <th scope="row" className="py-4 pr-4 font-normal">
              <TextLink href={`/auctions/${item.auctionId}`}>Auction {item.auctionId}</TextLink>
            </th>
            <td className="py-4 pr-4">{item.side === "Offer" ? "Lend" : "Borrow"}</td>
            <td className="tabular py-4 pr-4 text-right">{amount(BigInt(item.amount), USDC)}</td>
            <td className="tabular py-4 pr-4 text-right max-sm:hidden">
              {item.rateTick === null ? (
                <span className="text-ink-2">Sealed</span>
              ) : (
                rate(item.rateTick)
              )}
            </td>
            <td className="py-4 max-sm:hidden">
              <Tag tone="plain">{item.status}</Tag>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Loans({ account, series }: { account: Account; series: Map<number, Series> }) {
  if (account.obligations.length === 0) {
    return <Empty title="No loans.">This account has not borrowed.</Empty>;
  }
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-rule-strong text-small text-ink-2">
          <th scope="col" className="py-3 pr-4 font-semibold">
            Loan
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold">
            Owed
          </th>
          <th scope="col" className="py-3 pr-4 text-right font-semibold max-sm:hidden">
            Collateral
          </th>
          <th scope="col" className="py-3 font-semibold max-sm:hidden">
            State
          </th>
        </tr>
      </thead>
      <tbody>
        {account.obligations.map((item) => {
          const collateral = tokenOf(series.get(item.seriesId)?.params.collateral_token ?? "");
          return (
            <tr key={item.seriesId} className="border-b border-rule">
              <th scope="row" className="py-4 pr-4 font-normal">
                <TextLink href={`/auctions/${item.seriesId}`}>Auction {item.seriesId}</TextLink>
              </th>
              <td className="tabular py-4 pr-4 text-right">{amount(BigInt(item.debt), USDC)}</td>
              <td className="tabular py-4 pr-4 text-right max-sm:hidden">
                {amount(BigInt(item.collateral), collateral)}
              </td>
              <td className="py-4 max-sm:hidden">
                <Tag tone="plain">{item.status}</Tag>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Claims({ account }: { account: Account }) {
  if (account.claims.length === 0 && account.held.length === 0) {
    return (
      <Empty title="No claims.">This account holds no claim tokens and no held payments.</Empty>
    );
  }
  return (
    <dl className="flex flex-col">
      {account.claims.map((item) => (
        <div
          key={item.seriesId}
          className="flex items-baseline justify-between gap-6 border-b border-rule py-4"
        >
          <dt>
            <TextLink href={`/auctions/${item.seriesId}`}>
              Claims on auction {item.seriesId}
            </TextLink>
          </dt>
          <dd className="tabular font-semibold">{amount(BigInt(item.balance), USDC)}</dd>
        </div>
      ))}
      {account.held.map((item) => (
        <div
          key={`${item.market}-${item.token}`}
          className="flex items-baseline justify-between gap-6 border-b border-rule py-4"
        >
          <dt className="text-ink-2">Payment held for this account</dt>
          <dd className="tabular font-semibold">
            {amount(BigInt(item.amount), tokenOf(item.token))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function AccountSkeleton() {
  return (
    <div aria-busy="true" aria-label="Reading the account">
      <SkeletonRows rows={5} />
    </div>
  );
}

export async function AccountView({ address }: { address: string }) {
  await connection();
  let account: Account;
  let series: Map<number, Series>;
  let ledger: number | null;
  try {
    const [found, status] = await Promise.all([historyApi.account(address), historyApi.status()]);
    const loans = await Promise.all(
      found.obligations.map((item) => historyApi.series(item.seriesId))
    );
    account = found;
    series = new Map(loans.filter((item) => item !== null).map((item) => [item.id, item]));
    ledger = currentTo(status);
  } catch (error) {
    console.error(`account ${shortAddress(address)} could not be read`, error);
    return <HistoryUnavailable what="This account" />;
  }
  return (
    <div className="flex flex-col gap-20">
      <section aria-labelledby="account-orders-heading" className="flex flex-col gap-6">
        <Heading
          id="account-orders-heading"
          title="Orders"
          note="Every order this account placed, by auction."
        />
        <Orders account={account} />
      </section>
      <section aria-labelledby="account-loans-heading" className="flex flex-col gap-6">
        <Heading id="account-loans-heading" title="Loans" />
        <Loans account={account} series={series} />
      </section>
      <section aria-labelledby="account-claims-heading" className="flex flex-col gap-6">
        <Heading
          id="account-claims-heading"
          title="Claims and held payments"
          note="Each claim is redeemed when its loan ends: at face value, unless a collateral sale fell short."
        />
        <Claims account={account} />
        <Freshness currentTo={ledger} every={null} failing={false} />
      </section>
    </div>
  );
}
