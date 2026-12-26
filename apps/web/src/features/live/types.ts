export interface PriceState {
  id: string;
  code: string;
  standIn: boolean;
  limit: "Cap" | "Band" | null;
  sources: number;
  quorum: number;
  since: number | null;
  paused: boolean;
  price: { value: bigint; decimals: number } | null;
  refusal: string | null;
}

export interface LiveReadings {
  latestLedger: number;
  auctionsPaused: boolean;
  vaultPaused: boolean;
  saleBreaker: number;
  delayLedgers: number;
  prices: PriceState[];
}
