import type { AuctionStatus } from "@usance/api-schema";
import type { TokenRef } from "@/config/testnet";

export type Phase = "Pending" | "Commit" | "Reveal" | "Clearable" | Exclude<AuctionStatus, "Open">;

export interface AuctionRow {
  id: number;
  termDays: number;
  listed: boolean;
  collateral: TokenRef;
  purchase: TokenRef;
  status: AuctionStatus;
  commitStart: number;
  commitEnd: number;
  revealEnd: number;
  rateBp: number | null;
  matched: bigint | null;
}

export interface AuctionTerms {
  initialMarginBps: number;
  maintenanceMarginBps: number;
  bondBps: number;
  servicingFeeBps: number;
  penaltyBps: number;
  minOrder: bigint;
  minFunding: bigint;
  rateCapBp: number;
}

export interface OrderRow {
  owner: string;
  commitment: string;
  side: "Offer" | "Bid";
  amount: bigint;
  collateral: bigint;
  status: string;
  rateBp: number | null;
  fill: bigint | null;
}

export interface TxRow {
  event: string;
  hash: string;
  ledger: number;
  closedAt: number;
}

export interface SeriesTotals {
  lent: bigint;
  borrowed: bigint;
  debt: bigint;
  collected: bigint;
  claims: bigint;
  salesStarted: number;
  openSales: number;
}

export interface AuctionDetail extends AuctionRow {
  terms: AuctionTerms;
  orders: OrderRow[];
  revealed: { offers: bigint; bids: bigint };
  transactions: TxRow[];
  maturity: number;
  series: SeriesTotals | null;
}

export interface RateRecord {
  auctionId: number;
  collateral: string;
  rateBp: number;
  matched: bigint;
  revealEnd: number;
}

export interface TenorRecord {
  termDays: number;
  published: { rateBp: number; auctions: number; volume: bigint } | null;
  records: RateRecord[];
}

export interface RateRule {
  lookbackSeconds: number;
  minAuctions: number;
}

export interface RateBook {
  rule: RateRule;
  tenors: TenorRecord[];
  currentTo: number | null;
}
