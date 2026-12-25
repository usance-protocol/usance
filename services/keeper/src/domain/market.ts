export type AuctionStatus = "Open" | "Cleared" | "Failed" | "Cancelled";
export type OrderStatus = "Committed" | "Revealed" | "Voided" | "Refunded" | "Settled";
export type Side = "Bid" | "Offer";

export type Origin = { scheduleId: number; slot: number } | null;

export interface AuctionView {
  id: number;
  status: AuctionStatus;
  origin: Origin;
  commitStart: bigint;
  commitEnd: bigint;
  revealEnd: bigint;
  nextOrderId: number;
  matched: bigint;
  purchase: string;
  collateral: string;
  termDays: number;
}

export interface OrderView {
  id: number;
  side: Side;
  status: OrderStatus;
  owner: string;
  commitment: string;
}

export interface SeriesView {
  id: number;
  claimToken: string;
  nextSaleId: number;
  openSales: number;
  windowEnd: bigint;
}

export interface SaleView {
  id: number;
  needsRestart: boolean;
}

export interface Tracked {
  auction: AuctionView;
  orders: Map<number, OrderView>;
  withdrawn: Set<number>;
  series: SeriesView | null;
  obligations: Set<string>;
  sales: Map<number, SaleView>;
  closedSales: Set<number>;
  closedBorrowers: Set<string>;
  recorded: boolean;
  vaultOpen: Set<number>;
  vaultClosed: Set<number>;
}

export function tracked(auction: AuctionView): Tracked {
  return {
    auction,
    orders: new Map(),
    withdrawn: new Set(),
    series: null,
    obligations: new Set(),
    sales: new Map(),
    closedSales: new Set(),
    closedBorrowers: new Set(),
    recorded: false,
    vaultOpen: new Set(),
    vaultClosed: new Set(),
  };
}

export function isFinal(status: OrderStatus): boolean {
  return status === "Refunded" || status === "Settled";
}

export function hasSeries(auction: AuctionView): boolean {
  return auction.status === "Cleared" && auction.matched > 0n;
}

export function borrowers(entry: Tracked): Set<string> {
  const owners = new Set<string>();
  for (const order of entry.orders.values()) {
    if (order.side === "Bid" && order.status === "Settled") {
      owners.add(order.owner);
    }
  }
  return owners;
}

export function bidsFinal(entry: Tracked, owner: string): boolean {
  for (const order of entry.orders.values()) {
    if (order.side === "Bid" && order.owner === owner && !isFinal(order.status)) {
      return false;
    }
  }
  return true;
}

export function isDone(entry: Tracked): boolean {
  const { auction } = entry;
  if (auction.status === "Open") {
    return false;
  }
  if (entry.orders.size + entry.withdrawn.size < auction.nextOrderId) {
    return false;
  }
  for (const order of entry.orders.values()) {
    if (!isFinal(order.status)) {
      return false;
    }
  }
  if (entry.vaultOpen.size > 0) {
    return false;
  }
  if (!hasSeries(auction)) {
    return true;
  }
  return (
    entry.recorded &&
    entry.series !== null &&
    entry.series.openSales === 0 &&
    entry.obligations.size === 0
  );
}

export function inRevealWindow(auction: AuctionView, now: bigint): boolean {
  return auction.status === "Open" && now >= auction.commitEnd && now < auction.revealEnd;
}

export function inCommitWindow(auction: AuctionView, now: bigint): boolean {
  return auction.status === "Open" && now >= auction.commitStart && now < auction.commitEnd;
}
