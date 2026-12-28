import type { AuctionStatus } from "@usance/api-schema";

export interface WatchOrder {
  auctionId: number;
  commitment: string;
  status: string;
  fill: string | null;
  amount: string;
  bondForfeited: string | null;
  automatic: boolean;
}

export interface WatchAuction {
  id: number;
  status: AuctionStatus;
  commitEnd: number;
  revealEnd: number;
  rateTick: number | null;
}

export interface Snapshot {
  at: number;
  orders: readonly WatchOrder[];
  auctions: Readonly<Record<number, WatchAuction>>;
  loans: readonly { seriesId: number; windowEnd: number }[];
  claims: readonly { seriesId: number; windowEnd: number }[];
  sales: readonly { seriesId: number; saleId: number }[];
}

export interface Notice {
  key: string;
  title: string;
  body: string;
  href: string;
}

const HOUR = 3600;
const DAY = 24 * HOUR;

const CLOCK = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});
const clock = (seconds: number) => `${CLOCK.format(new Date(seconds * 1000))} UTC`;
const pct = (ticks: number) => `${(ticks / 100).toFixed(2)}%`;

function crossed(prev: Snapshot, next: Snapshot, at: number): boolean {
  return prev.at < at && at <= next.at;
}

function outcome(order: WatchOrder, auction: WatchAuction | undefined): Notice | null {
  const id = order.auctionId;
  const href = `/desk/history/${id}`;
  const key = `outcome:${id}:${order.commitment}`;
  if (order.status === "Voided") {
    return {
      key,
      title: `Order set aside · auction ${id}`,
      body: "At your revealed rate the collateral was below what the loan needs, so the order left the auction. Nothing is lost; it comes back to you, bond included.",
      href,
    };
  }
  if (order.status === "Refunded") {
    if (order.bondForfeited !== null && BigInt(order.bondForfeited) > BigInt(0)) {
      return {
        key,
        title: `Bond kept · auction ${id}`,
        body: "Your order was not revealed before reveals closed, so its bond was kept. The rest came back to you.",
        href,
      };
    }
    if (auction?.status === "Failed" || auction?.status === "Cancelled") {
      return {
        key,
        title: `Auction ${id} did not clear`,
        body: "Everything you put in came back to you, bond included.",
        href,
      };
    }
    return {
      key,
      title: `Order returned · auction ${id}`,
      body: "Everything you put in came back to you, bond included.",
      href,
    };
  }
  if (order.status === "Settled") {
    const rate =
      auction?.rateTick === null || auction === undefined
        ? "The auction cleared."
        : `The auction cleared at ${pct(auction.rateTick)}.`;
    const fill = BigInt(order.fill ?? "0");
    const amount = BigInt(order.amount);
    const result =
      fill >= amount
        ? "Your order was matched in full."
        : fill > BigInt(0)
          ? "Your order was matched in part; the rest came back to you."
          : "Your order was not matched; everything came back to you, bond included.";
    const title = fill > BigInt(0) ? `Matched · auction ${id}` : `Not matched · auction ${id}`;
    return { key, title, body: `${rate} ${result}`, href };
  }
  return null;
}

export function noticesFor(prev: Snapshot | null, next: Snapshot): Notice[] {
  if (prev === null || next.at <= prev.at) return [];
  const notices: Notice[] = [];
  const before = new Map(prev.orders.map((order) => [order.commitment, order]));
  for (const order of next.orders) {
    const id = order.auctionId;
    const auction = next.auctions[id];
    const was = before.get(order.commitment);
    if (was !== undefined && was.status !== order.status) {
      if (order.status === "Revealed") {
        notices.push({
          key: `revealed:${id}:${order.commitment}`,
          title: `Rate revealed · auction ${id}`,
          body: "Your sealed rate is now open. The auction clears when reveals close.",
          href: `/desk/history/${id}`,
        });
      } else {
        const done = outcome(order, auction);
        if (done !== null) notices.push(done);
      }
    }
    if (order.status !== "Committed" || order.automatic || auction === undefined) continue;
    if (next.at >= auction.revealEnd) continue;
    if (crossed(prev, next, auction.commitEnd)) {
      notices.push({
        key: `reveal-open:${id}:${order.commitment}`,
        title: `Reveal your rate · auction ${id}`,
        body: `Reveals are open until ${clock(auction.revealEnd)}. Reveal from Positions before then, or the bond is kept.`,
        href: "/desk",
      });
    }
    if (crossed(prev, next, auction.revealEnd - HOUR)) {
      notices.push({
        key: `reveal-hour:${id}:${order.commitment}`,
        title: `One hour left to reveal · auction ${id}`,
        body: `Your order is still sealed. Reveal it before ${clock(auction.revealEnd)}, or the bond is kept.`,
        href: "/desk",
      });
    }
  }
  for (const loan of next.loans) {
    if (next.at >= loan.windowEnd) continue;
    const href = `/desk/loans/${loan.seriesId}`;
    if (crossed(prev, next, loan.windowEnd - DAY)) {
      notices.push({
        key: `repay-day:${loan.seriesId}`,
        title: `Repay within 24 hours · loan ${loan.seriesId}`,
        body: `The repayment window closes at ${clock(loan.windowEnd)} tomorrow. After that, the collateral can be sold to repay the lenders.`,
        href,
      });
    }
    if (crossed(prev, next, loan.windowEnd - HOUR)) {
      notices.push({
        key: `repay-hour:${loan.seriesId}`,
        title: `One hour left to repay · loan ${loan.seriesId}`,
        body: `The repayment window closes at ${clock(loan.windowEnd)}. After that, the collateral can be sold to repay the lenders.`,
        href,
      });
    }
  }
  for (const claim of next.claims) {
    if (crossed(prev, next, claim.windowEnd)) {
      notices.push({
        key: `redeem:${claim.seriesId}`,
        title: `Claims ready to redeem · loan ${claim.seriesId}`,
        body: "The repayment window has closed. Redeem your claims from Positions.",
        href: "/desk",
      });
    }
  }
  const known = new Set(prev.sales.map((sale) => `${sale.seriesId}:${sale.saleId}`));
  for (const sale of next.sales) {
    if (known.has(`${sale.seriesId}:${sale.saleId}`)) continue;
    notices.push({
      key: `sale:${sale.seriesId}:${sale.saleId}`,
      title: `Collateral on sale · loan ${sale.seriesId}`,
      body: "Your loan fell below its margin or was not repaid in time, so part of its collateral is being sold to repay the lenders.",
      href: `/desk/sales/${sale.seriesId}/${sale.saleId}`,
    });
  }
  return notices;
}
