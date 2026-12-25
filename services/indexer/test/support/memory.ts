import type {
  AuctionRow,
  CalendarRow,
  MarketTermsRow,
  SlotRow,
  ClaimBalanceRow,
  ClaimTokenRow,
  HeldRow,
  Market,
  ObligationRow,
  OrderRow,
  RateRow,
  ReserveRow,
  SaleRow,
  SeriesRow,
  VaultAccountRow,
  VaultClaimRow,
  VaultPositionRow,
  VaultQueuedRow,
} from "../../src/domain/rows.js";
import type { Projection } from "../../src/ports/projection.js";

export class MemoryProjection implements Projection {
  readonly auctions = new Map<number, AuctionRow>();
  readonly orders = new Map<string, OrderRow>();
  readonly seriesRows = new Map<number, SeriesRow>();
  readonly obligations = new Map<string, ObligationRow>();
  readonly sales = new Map<string, SaleRow>();
  readonly claimBalances = new Map<string, ClaimBalanceRow>();
  readonly helds = new Map<string, HeldRow>();
  readonly reserves = new Map<string, ReserveRow>();
  readonly rates: RateRow[] = [];
  readonly claimTokens = new Map<string, ClaimTokenRow>();
  readonly marketTermsRows = new Map<string, MarketTermsRow>();
  readonly calendars = new Map<number, CalendarRow>();
  readonly slots = new Map<string, SlotRow>();
  readonly vaultAccounts = new Map<string, VaultAccountRow>();
  readonly queued = new Map<string, VaultQueuedRow>();
  readonly vaultPositions = new Map<string, VaultPositionRow>();
  readonly vaultClaims = new Map<string, VaultClaimRow>();

  async vaultAccount(lender: string) {
    return this.vaultAccounts.get(lender);
  }
  async putVaultAccount(row: VaultAccountRow) {
    this.vaultAccounts.set(row.lender, row);
  }
  async queuedOpen(lender: string, scheduleId: number, slot: number) {
    return [...this.queued.values()].find(
      (row) =>
        row.lender === lender &&
        row.scheduleId === scheduleId &&
        row.slot === slot &&
        row.status === "Queued"
    );
  }
  async putQueued(row: VaultQueuedRow) {
    this.queued.set(row.queuedEvent, row);
  }
  async vaultPosition(auctionId: number, commitment: string) {
    return this.vaultPositions.get(`${auctionId}/${commitment}`);
  }
  async putVaultPosition(row: VaultPositionRow) {
    this.vaultPositions.set(`${row.auctionId}/${row.commitment}`, row);
  }
  async vaultClaim(lender: string, seriesId: number) {
    return this.vaultClaims.get(`${lender}/${seriesId}`);
  }
  async putVaultClaim(row: VaultClaimRow) {
    this.vaultClaims.set(`${row.lender}/${row.seriesId}`, row);
  }

  async marketTerms(purchase: string, collateral: string, termDays: number) {
    return this.marketTermsRows.get(`${purchase}/${collateral}/${termDays}`);
  }
  async putMarketTerms(row: MarketTermsRow) {
    this.marketTermsRows.set(`${row.purchase}/${row.collateral}/${row.termDays}`, row);
  }
  async calendar(scheduleId: number) {
    return this.calendars.get(scheduleId);
  }
  async putCalendar(row: CalendarRow) {
    this.calendars.set(row.scheduleId, row);
  }
  async slot(scheduleId: number, slot: number) {
    return this.slots.get(`${scheduleId}/${slot}`);
  }
  async addSlot(row: SlotRow) {
    this.slots.set(`${row.scheduleId}/${row.slot}`, row);
  }

  async auction(auctionId: number) {
    return this.auctions.get(auctionId);
  }
  async putAuction(row: AuctionRow) {
    this.auctions.set(row.auctionId, row);
  }
  async order(auctionId: number, owner: string, commitment: string) {
    return this.orders.get(`${auctionId}/${owner}/${commitment}`);
  }
  async putOrder(row: OrderRow) {
    this.orders.set(`${row.auctionId}/${row.owner}/${row.commitment}`, row);
  }
  async series(seriesId: number) {
    return this.seriesRows.get(seriesId);
  }
  async putSeries(row: SeriesRow) {
    this.seriesRows.set(row.seriesId, row);
  }
  async obligation(seriesId: number, borrower: string) {
    return this.obligations.get(`${seriesId}/${borrower}`);
  }
  async putObligation(row: ObligationRow) {
    this.obligations.set(`${row.seriesId}/${row.borrower}`, row);
  }
  async sale(seriesId: number, saleId: number) {
    return this.sales.get(`${seriesId}/${saleId}`);
  }
  async putSale(row: SaleRow) {
    this.sales.set(`${row.seriesId}/${row.saleId}`, row);
  }
  async claimBalance(seriesId: number, holder: string) {
    return this.claimBalances.get(`${seriesId}/${holder}`);
  }
  async putClaimBalance(row: ClaimBalanceRow) {
    this.claimBalances.set(`${row.seriesId}/${row.holder}`, row);
  }
  async held(market: Market, token: string, owner: string) {
    return this.helds.get(`${market}/${token}/${owner}`);
  }
  async putHeld(row: HeldRow) {
    this.helds.set(`${row.market}/${row.token}/${row.owner}`, row);
  }
  async reserve(market: Market, token: string) {
    return this.reserves.get(`${market}/${token}`);
  }
  async putReserve(row: ReserveRow) {
    this.reserves.set(`${row.market}/${row.token}`, row);
  }
  async addRate(row: RateRow) {
    this.rates.push(row);
  }
  async claimToken(contract: string) {
    return this.claimTokens.get(contract);
  }
  async addClaimToken(row: ClaimTokenRow) {
    this.claimTokens.set(row.contract, row);
  }
}
