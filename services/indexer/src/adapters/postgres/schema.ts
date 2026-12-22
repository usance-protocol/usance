export interface EventsTable {
  id: string;
  ledger: string;
  closed_at: string;
  tx_hash: string;
  contract: string;
  source: string;
  name: string | null;
  topics: string[];
  value: string;
  data: unknown;
}

export interface MetaTable {
  key: string;
  value: string;
}

export interface PositionTable {
  id: number;
  next_ledger: string;
}

export interface AuctionsTable {
  auction_id: string;
  config: unknown;
  status: string;
  next_order_id: string;
  rate_tick: string | null;
  matched: string | null;
  created_ledger: string;
}

export interface OrdersTable {
  auction_id: string;
  order_id: string;
  owner: string;
  side: string;
  amount: string;
  collateral: string;
  bond: string;
  status: string;
  rate_tick: string | null;
  fill: string | null;
  obligation: string | null;
  fee: string | null;
  bond_forfeited: string | null;
}

export interface SeriesTable {
  series_id: string;
  claim_token: string;
  params: unknown;
  lent: string;
  borrowed: string;
  debt: string;
  collected: string;
  claims: string;
  on_sale: string;
  open_sales: string;
  next_sale_id: string;
  recovered_cash: string;
  recovered_claims: string;
}

export interface ObligationsTable {
  series_id: string;
  borrower: string;
  debt: string;
  collateral: string;
  status: string;
}

export interface SalesTable {
  series_id: string;
  sale_id: string;
  borrower: string;
  starter: string;
  debt: string;
  target: string;
  starter_share: string;
  lot: string;
  top: string;
  started: string;
  open: boolean;
  surplus: string | null;
  shortfall: string | null;
}

export interface ClaimBalancesTable {
  series_id: string;
  holder: string;
  balance: string;
}

export interface HeldTable {
  market: string;
  token: string;
  owner: string;
  amount: string;
}

export interface ReservesTable {
  market: string;
  token: string;
  amount: string;
}

export interface RatesTable {
  term_days: string;
  auction_id: string;
  rate_tick: string;
  matched: string;
  reveal_end: string;
  ledger: string;
}

export interface ClaimTokensTable {
  contract: string;
  series_id: string;
  added_by: string;
}

export interface MarketTermsTable {
  purchase: string;
  collateral: string;
  term_days: string;
  terms: unknown;
  paused: boolean;
}

export interface CalendarsTable {
  schedule_id: string;
  schedule: unknown;
  ended: boolean;
}

export interface CalendarSlotsTable {
  schedule_id: string;
  slot: string;
  auction_id: string;
}

export interface Database {
  events: EventsTable;
  meta: MetaTable;
  position: PositionTable;
  auctions: AuctionsTable;
  orders: OrdersTable;
  series: SeriesTable;
  obligations: ObligationsTable;
  sales: SalesTable;
  claim_balances: ClaimBalancesTable;
  held: HeldTable;
  reserves: ReservesTable;
  rates: RatesTable;
  claim_tokens: ClaimTokensTable;
  market_terms: MarketTermsTable;
  calendars: CalendarsTable;
  calendar_slots: CalendarSlotsTable;
}

export const PROJECTION_TABLES = [
  "auctions",
  "orders",
  "series",
  "obligations",
  "sales",
  "claim_balances",
  "held",
  "reserves",
  "rates",
  "claim_tokens",
  "market_terms",
  "calendars",
  "calendar_slots",
] as const;
