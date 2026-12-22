import type { AuctionView, OrderView, SaleView, SeriesView } from "../domain/market.js";

export interface Ledger {
  sequence: number;
  closeTime: bigint;
}

export interface ChainReader {
  latest(): Promise<Ledger>;
  auction(id: number): Promise<AuctionView | null>;
  order(auctionId: number, orderId: number): Promise<OrderView>;
  series(id: number): Promise<SeriesView | null>;
  hasObligation(seriesId: number, borrower: string): Promise<boolean>;
  sale(seriesId: number, saleId: number): Promise<SaleView | null>;
  balance(): Promise<bigint>;
}
