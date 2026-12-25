import type {
  AuctionRow,
  CalendarRow,
  ClaimBalanceRow,
  ClaimTokenRow,
  HeldRow,
  Market,
  MarketTermsRow,
  ObligationRow,
  OrderRow,
  RateRow,
  ReserveRow,
  SaleRow,
  SeriesRow,
  SlotRow,
  VaultAccountRow,
  VaultClaimRow,
  VaultPositionRow,
  VaultQueuedRow,
} from "../domain/rows.js";

export interface Projection {
  auction(auctionId: number): Promise<AuctionRow | undefined>;
  putAuction(row: AuctionRow): Promise<void>;
  order(auctionId: number, owner: string, commitment: string): Promise<OrderRow | undefined>;
  putOrder(row: OrderRow): Promise<void>;
  series(seriesId: number): Promise<SeriesRow | undefined>;
  putSeries(row: SeriesRow): Promise<void>;
  obligation(seriesId: number, borrower: string): Promise<ObligationRow | undefined>;
  putObligation(row: ObligationRow): Promise<void>;
  sale(seriesId: number, saleId: number): Promise<SaleRow | undefined>;
  putSale(row: SaleRow): Promise<void>;
  claimBalance(seriesId: number, holder: string): Promise<ClaimBalanceRow | undefined>;
  putClaimBalance(row: ClaimBalanceRow): Promise<void>;
  held(market: Market, token: string, owner: string): Promise<HeldRow | undefined>;
  putHeld(row: HeldRow): Promise<void>;
  reserve(market: Market, token: string): Promise<ReserveRow | undefined>;
  putReserve(row: ReserveRow): Promise<void>;
  addRate(row: RateRow): Promise<void>;
  claimToken(contract: string): Promise<ClaimTokenRow | undefined>;
  addClaimToken(row: ClaimTokenRow): Promise<void>;
  marketTerms(
    purchase: string,
    collateral: string,
    termDays: number
  ): Promise<MarketTermsRow | undefined>;
  putMarketTerms(row: MarketTermsRow): Promise<void>;
  calendar(scheduleId: number): Promise<CalendarRow | undefined>;
  putCalendar(row: CalendarRow): Promise<void>;
  slot(scheduleId: number, slot: number): Promise<SlotRow | undefined>;
  addSlot(row: SlotRow): Promise<void>;
  vaultAccount(lender: string): Promise<VaultAccountRow | undefined>;
  putVaultAccount(row: VaultAccountRow): Promise<void>;
  queuedOpen(lender: string, scheduleId: number, slot: number): Promise<VaultQueuedRow | undefined>;
  putQueued(row: VaultQueuedRow): Promise<void>;
  vaultPosition(auctionId: number, commitment: string): Promise<VaultPositionRow | undefined>;
  putVaultPosition(row: VaultPositionRow): Promise<void>;
  vaultClaim(lender: string, seriesId: number): Promise<VaultClaimRow | undefined>;
  putVaultClaim(row: VaultClaimRow): Promise<void>;
}
