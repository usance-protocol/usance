import type { auction, locker } from "@usance/sdk";

export type AuctionStatus = "Open" | "Cleared" | "Failed" | "Cancelled";
export type OrderStatus =
  "Committed" | "Cancelled" | "Revealed" | "Voided" | "Refunded" | "Settled";
export type Side = "Offer" | "Bid";
export type Market = "auction" | "locker";

export interface AuctionRow {
  auctionId: number;
  config: auction.AuctionConfig;
  status: AuctionStatus;
  nextOrderId: number;
  rateTick: number | null;
  matched: bigint | null;
  createdLedger: number;
}

export interface OrderRow {
  auctionId: number;
  orderId: number;
  owner: string;
  side: Side;
  amount: bigint;
  collateral: bigint;
  bond: bigint;
  status: OrderStatus;
  rateTick: number | null;
  fill: bigint | null;
  obligation: bigint | null;
  fee: bigint | null;
  bondForfeited: bigint | null;
  sealed: string | null;
}

export interface SeriesRow {
  seriesId: number;
  claimToken: string;
  params: locker.SeriesParams;
  lent: bigint;
  borrowed: bigint;
  debt: bigint;
  collected: bigint;
  claims: bigint;
  onSale: bigint;
  openSales: number;
  nextSaleId: number;
  recoveredCash: bigint;
  recoveredClaims: bigint;
}

export type ObligationStatus = "Open" | "Repaid" | "Liquidated";

export interface ObligationRow {
  seriesId: number;
  borrower: string;
  debt: bigint;
  collateral: bigint;
  status: ObligationStatus;
}

export interface SaleRow {
  seriesId: number;
  saleId: number;
  borrower: string;
  starter: string;
  debt: bigint;
  target: bigint;
  starterShare: bigint;
  lot: bigint;
  top: bigint;
  started: bigint;
  open: boolean;
  surplus: bigint | null;
  shortfall: bigint | null;
}

export interface ClaimBalanceRow {
  seriesId: number;
  holder: string;
  balance: bigint;
}

export interface HeldRow {
  market: Market;
  token: string;
  owner: string;
  amount: bigint;
}

export interface ReserveRow {
  market: Market;
  token: string;
  amount: bigint;
}

export interface RateRow {
  termDays: number;
  auctionId: number;
  rateTick: number;
  matched: bigint;
  revealEnd: bigint;
  ledger: number;
}

export interface ClaimTokenRow {
  contract: string;
  seriesId: number;
  addedBy: string;
}

export interface MarketTermsRow {
  purchase: string;
  collateral: string;
  termDays: number;
  terms: auction.Terms;
  paused: boolean;
}

export interface CalendarRow {
  scheduleId: number;
  schedule: auction.Schedule;
  ended: boolean;
}

export interface SlotRow {
  scheduleId: number;
  slot: number;
  auctionId: number;
}

export interface VaultAccountRow {
  lender: string;
  bTokens: bigint;
  blndPaid: bigint;
}

export type QueuedStatus = "Queued" | "Cancelled" | "Committed";

export interface VaultQueuedRow {
  queuedEvent: string;
  lender: string;
  scheduleId: number;
  slot: number;
  amount: bigint;
  status: QueuedStatus;
  auctionId: number | null;
  orderId: number | null;
}

export type PositionStatus = "Open" | "Collected";

export interface VaultPositionRow {
  auctionId: number;
  orderId: number;
  lender: string;
  amount: bigint;
  bond: bigint;
  status: PositionStatus;
  cash: bigint | null;
  claims: bigint | null;
}

export interface VaultClaimRow {
  lender: string;
  seriesId: number;
  claims: bigint;
}
