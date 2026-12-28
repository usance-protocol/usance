import { TESTNET, type TokenRef } from "@/config/testnet";
import { shortAddress, utcTime } from "@/lib/format";
import { Empty, Heading, rate, Tag, TextLink, amount } from "./parts";
import type { Tone } from "./describe";
import type { OrderRow, TxRow } from "./types";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  Committed: { label: "Sealed", tone: "plain" },
  Cancelled: { label: "Cancelled", tone: "plain" },
  Revealed: { label: "Revealed", tone: "accent" },
  Voided: { label: "Set aside", tone: "warn" },
  Refunded: { label: "Refunded", tone: "plain" },
  Settled: { label: "Settled", tone: "good" },
};

const EVENTS: Record<string, string> = {
  AuctionCreated: "Auction created",
  ScheduledAuctionOpened: "Opened from the calendar",
  Committed: "Order sealed",
  CommitCancelled: "Order cancelled",
  Revealed: "Order revealed",
  AuctionCleared: "Cleared",
  AuctionFailed: "Did not clear",
  AuctionCancelled: "Cancelled",
  Settled: "Order settled",
  Refunded: "Order refunded",
  Voided: "Order set aside: collateral short at its rate",
};

function owner(address: string) {
  return address === TESTNET.contracts.lendVault ? "Lend vault" : shortAddress(address);
}

export function OrdersTable({ orders, purchase }: { orders: OrderRow[]; purchase: TokenRef }) {
  if (orders.length === 0) {
    return (
      <Empty title="No orders yet.">
        Sealed orders appear here as they are placed. Each one&apos;s rate shows only once it is
        revealed.
      </Empty>
    );
  }
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-rule-strong text-small text-ink-2">
          <th scope="col" className="py-3 pr-4 font-semibold">
            Account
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
          <th scope="col" className="py-3 pr-4 text-right font-semibold max-md:hidden">
            Filled
          </th>
          <th scope="col" className="py-3 font-semibold max-sm:hidden">
            State
          </th>
        </tr>
      </thead>
      <tbody>
        {orders.map((item) => {
          const status = STATUS[item.status] ?? { label: item.status, tone: "plain" as const };
          return (
            <tr key={`${item.owner}-${item.commitment}`} className="border-b border-rule">
              <th scope="row" className="py-4 pr-4 font-normal">
                <TextLink href={`/accounts/${item.owner}`}>
                  <span className="mono-87 font-mono text-[12px]">{owner(item.owner)}</span>
                </TextLink>
              </th>
              <td className="py-4 pr-4">{item.side === "Offer" ? "Lend" : "Borrow"}</td>
              <td className="tabular py-4 pr-4 text-right">{amount(item.amount, purchase)}</td>
              <td className="tabular py-4 pr-4 text-right max-sm:hidden">
                {item.rateBp === null ? (
                  <span className="text-ink-2">Sealed</span>
                ) : (
                  rate(item.rateBp)
                )}
              </td>
              <td className="tabular py-4 pr-4 text-right max-md:hidden">
                {item.fill === null ? (
                  <span className="text-ink-2">None</span>
                ) : (
                  amount(item.fill, purchase)
                )}
              </td>
              <td className="py-4 max-sm:hidden">
                <Tag tone={status.tone}>{status.label}</Tag>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Transactions({ transactions }: { transactions: TxRow[] }) {
  return (
    <section aria-labelledby="tx-heading" className="flex flex-col gap-6">
      <Heading
        id="tx-heading"
        title="Transactions"
        note="Every step of this auction on Stellar Testnet, oldest first."
      />
      <ol className="flex flex-col">
        {transactions.map((item) => (
          <li
            key={`${item.hash}-${item.event}`}
            className="grid grid-cols-1 gap-1 border-b border-rule py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-baseline sm:gap-6"
          >
            <span className="font-medium">{EVENTS[item.event] ?? item.event}</span>
            <span className="text-small text-ink-2">{utcTime(item.closedAt)}</span>
            <a
              href={`${TESTNET.explorer}/tx/${item.hash}`}
              className="mono-87 font-mono text-[12px] text-link underline-offset-4 hover:underline"
            >
              {shortAddress(item.hash, 8, 6)}
              <span className="sr-only">, this transaction in the block explorer</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
