export interface RatePoint {
  auctionId: number;
  rateBp: number;
  matched: bigint;
}

export interface TenorRate {
  termDays: number;
  rateBp: number | null;
  history: RatePoint[];
  next: NextAuction | null;
}

export interface ClearedAuction {
  id: number;
  collateral: string;
  termDays: number;
  rateBp: number;
  matched: bigint;
}

export interface NextAuction {
  termDays: number;
  collateral: string;
  opensAt: number;
}

export interface ListedMarket {
  collateral: string;
  code: string;
  name: string;
  standIn: boolean;
  termDays: number;
  initialMarginBps: number;
  maintenanceMarginBps: number;
  servicingFeeBps: number;
  bondBps: number;
  paused: boolean;
}

export interface MarketSnapshot {
  asOf: number;
  tenors: TenorRate[];
  recent: ClearedAuction[];
  cleared: { count: number; matched: bigint };
  next: NextAuction | null;
  markets: ListedMarket[];
}

export type MarketResult = { ok: true; market: MarketSnapshot } | { ok: false; reason: string };
