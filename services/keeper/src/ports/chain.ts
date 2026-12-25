import type { CalendarView } from "../domain/calendar.js";
import type { AuctionView, OrderView, SaleView, SeriesView } from "../domain/market.js";
import type { Roles } from "../domain/rent.js";

export interface Ledger {
  sequence: number;
  closeTime: bigint;
}

export interface ChainReader {
  latest(): Promise<Ledger>;
  auction(id: number): Promise<AuctionView | null>;
  calendar(id: number): Promise<CalendarView | null>;
  order(auctionId: number, orderId: number): Promise<OrderView | null>;
  series(id: number): Promise<SeriesView | null>;
  hasObligation(seriesId: number, borrower: string): Promise<boolean>;
  sale(seriesId: number, saleId: number): Promise<SaleView | null>;
  balance(): Promise<bigint>;
  roles(contract: string): Promise<Roles[]>;
  claimSupply(token: string): Promise<bigint>;
  sealed(auctionId: number, orderId: number): Promise<Uint8Array | null>;
  vaultPosition(auctionId: number, orderId: number): Promise<string | null>;
  vaultQueued(lender: string, scheduleId: number, slot: number): Promise<boolean>;
  vaultClaims(lender: string, seriesId: number): Promise<bigint>;
}
