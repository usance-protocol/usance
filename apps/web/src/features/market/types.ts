export interface TenorRate {
  termDays: number;
  rateBp: number;
  changeBp: number;
  history: number[];
  matched: number[];
}

export interface ClearedAuction {
  id: number;
  market: string;
  termDays: number;
  rateBp: number;
  matchedUsdc: number;
  txHash: string;
}

export interface MarketSnapshot {
  source: "sample" | "live";
  tenors: TenorRate[];
  recent: ClearedAuction[];
  totals: { auctionsCleared: number; matchedUsdc: number; borrowersAndLenders: number };
  nextAuction: { id: number; termDays: number; everyHours: number };
}
