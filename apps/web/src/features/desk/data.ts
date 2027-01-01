import { Asset } from "@stellar/stellar-sdk";
import {
  auction,
  claimToken,
  lendVault,
  locker,
  oracleGuard,
  rateFeed,
  type AuctionKey,
  collateralValue,
  type Price,
} from "@usance/sdk";
import type {
  Account,
  AuctionDetail,
  AuctionSummary,
  Calendar,
  Market,
  Rate,
  Sale,
  Series,
  Status,
  VaultLender,
} from "@usance/api-schema";
import { BROWSER_RPC_URL } from "@/config/api";
import { isListed, TESTNET } from "@/config/testnet";
import { historyApi } from "@/lib/history";
import { patiently, refusal } from "@/lib/rpc";
import { CETES, quoteXlmFor, smallestLoanNeed } from "./exchange";

export const XLM_CONTRACT = Asset.native().contractId(TESTNET.networkPassphrase);

const options = { rpcUrl: BROWSER_RPC_URL, networkPassphrase: TESTNET.networkPassphrase };

export const deskKeys = {
  account: (address: string) => ["desk", address] as const,
  balances: (address: string) => ["desk", address, "balances"] as const,
  history: (address: string) => ["desk", address, "history"] as const,
  loans: (address: string) => ["desk", address, "loans"] as const,
  auctions: () => ["desk", "auctions"] as const,
  allAuctions: () => ["desk", "all-auctions"] as const,
  series: (ids: readonly number[]) => ["desk", "series", ...ids] as const,
  auction: (id: number) => ["desk", "auction", id] as const,
  price: (token: string) => ["desk", "price", token] as const,
  auctionKey: (id: number) => ["desk", "auction-key", id] as const,
  vault: (address: string) => ["desk", address, "vault"] as const,
  calendars: () => ["desk", "calendars"] as const,
  schedule: () => ["desk", "schedule"] as const,
  record: () => ["desk", "record"] as const,
  rates: () => ["desk", "rates"] as const,
  sales: () => ["desk", "sales"] as const,
  feed: () => ["desk", "feed"] as const,
  cetesQuote: () => ["desk", "cetes-quote"] as const,
};

export type Holding = bigint | "no-trustline";

export interface Balances {
  xlm: Holding;
  usdc: Holding;
  collateral: Record<string, Holding>;
}

const SAC_ACCOUNT_MISSING = /Error\(Contract, #6\)/;
const SAC_TRUSTLINE_MISSING = /Error\(Contract, #13\)/;

export async function readHolding(token: string, address: string): Promise<Holding> {
  const client = new claimToken.Client({ ...options, contractId: token });
  try {
    return (await patiently(() => client.balance({ account: address }))).result;
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (SAC_TRUSTLINE_MISSING.test(text)) return "no-trustline";
    if (SAC_ACCOUNT_MISSING.test(text)) return BigInt(0);
    throw error;
  }
}

export function held(holding: Holding | undefined): bigint {
  return typeof holding === "bigint" ? holding : BigInt(0);
}

export async function readBalances(address: string): Promise<Balances> {
  const [xlm, usdc, ...collateral] = await Promise.all([
    readHolding(XLM_CONTRACT, address),
    readHolding(TESTNET.usdc, address),
    ...TESTNET.collaterals.map((item) => readHolding(item.id, address)),
  ]);
  return {
    xlm,
    usdc,
    collateral: Object.fromEntries(
      TESTNET.collaterals.map((item, at) => [item.id, collateral[at] ?? "no-trustline"])
    ),
  };
}

export interface AccountHistory {
  account: Account;
  vault: VaultLender | null;
  status: Status;
}

export async function readHistory(address: string): Promise<AccountHistory> {
  const [account, vault, status] = await Promise.all([
    historyApi.account(address),
    historyApi.vaultLender(address),
    historyApi.status(),
  ]);
  return { account, vault, status };
}

export interface LoanView {
  seriesId: number;
  series: Series;
  debt: bigint;
  collateral: bigint;
  collateralValue: bigint;
  maintenanceRequired: bigint;
}

export async function readLoans(
  address: string,
  seriesIds: readonly number[]
): Promise<LoanView[]> {
  const client = new locker.Client({ ...options, contractId: TESTNET.contracts.locker });
  const found = await Promise.all(
    seriesIds.map(async (seriesId) => {
      const [series, obligation, health] = await Promise.all([
        historyApi.series(seriesId),
        patiently(() => client.obligation({ series_id: seriesId, borrower: address })),
        patiently(() => client.health({ series_id: seriesId, borrower: address })),
      ]);
      if (series === null) return null;
      const owed = refusal(obligation, locker.Error);
      if (owed === "ObligationNotFound") return null;
      if (owed !== null) throw new Error(`loan ${seriesId}: ${owed}`);
      const value = refusal(health, locker.Error);
      if (value !== null) throw new Error(`the health of loan ${seriesId}: ${value}`);
      const { debt, collateral } = obligation.result.unwrap();
      const { collateral_value, maintenance_required } = health.result.unwrap();
      return {
        seriesId,
        series,
        debt,
        collateral,
        collateralValue: collateral_value,
        maintenanceRequired: maintenance_required,
      };
    })
  );
  return found.filter((item): item is LoanView => item !== null && item.debt > BigInt(0));
}

export async function readOpenAuctions(): Promise<{ auctions: AuctionSummary[]; status: Status }> {
  const [auctions, status] = await Promise.all([historyApi.auctions(), historyApi.status()]);
  return {
    auctions: auctions.filter(
      (item) => item.status === "Open" && isListed(item.collateralToken, item.termDays)
    ),
    status,
  };
}

export async function readAuction(id: number): Promise<AuctionDetail | null> {
  return historyApi.auction(id);
}

export async function readPrice(token: string): Promise<Price | null> {
  const client = new oracleGuard.Client({ ...options, contractId: TESTNET.contracts.oracleGuard });
  const call = await patiently(() => client.price({ base: token, quote: TESTNET.usdc }));
  const reason = refusal(call, oracleGuard.OracleError);
  if (reason !== null) return null;
  const { value, decimals } = call.result.unwrap();
  return { value, decimals };
}

export async function readAllAuctions(): Promise<AuctionSummary[]> {
  return historyApi.auctions();
}

export async function readSeries(ids: readonly number[]): Promise<Series[]> {
  const found = await Promise.all(ids.map((id) => historyApi.series(id)));
  return found.filter((item): item is Series => item !== null);
}

export async function readAuctionKey(auctionId: number): Promise<AuctionKey> {
  const client = new auction.Client({ ...options, contractId: TESTNET.contracts.auction });
  const call = await patiently(() => client.auction({ auction_id: auctionId }));
  const reason = refusal(call, auction.Error);
  if (reason !== null) throw new Error(`auction ${auctionId}: ${reason}`);
  const { origin } = call.result.unwrap();
  return origin.tag === "Slot"
    ? { scheduleId: origin.values[0], slot: origin.values[1] }
    : { auctionId };
}

export async function readVaultValue(address: string): Promise<bigint> {
  const client = new lendVault.Client({ ...options, contractId: TESTNET.contracts.lendVault });
  const call = await patiently(() => client.value({ lender: address }));
  const reason = refusal(call, lendVault.Error);
  if (reason !== null) throw new Error(`the vault value: ${reason}`);
  return call.result.unwrap();
}

export async function readVaultEmissions(): Promise<{ claimed: bigint; paid: bigint }> {
  const client = new lendVault.Client({ ...options, contractId: TESTNET.contracts.lendVault });
  const call = await patiently(() => client.emissions());
  const [claimed, paid] = call.result;
  return { claimed, paid };
}

export async function readCalendars() {
  const calendars = await historyApi.calendars();
  return calendars.filter(
    (item) => !item.ended && isListed(item.schedule.collateral_token, item.schedule.term_days)
  );
}

export interface ScheduleData {
  calendars: Calendar[];
  markets: Market[];
  auctions: AuctionSummary[];
}

export async function readSchedule(): Promise<ScheduleData> {
  const [calendars, markets, auctions] = await Promise.all([
    historyApi.calendars(),
    historyApi.markets(),
    historyApi.auctions(),
  ]);
  return {
    calendars: calendars.filter((item) =>
      isListed(item.schedule.collateral_token, item.schedule.term_days)
    ),
    markets,
    auctions,
  };
}

export async function readRecord(): Promise<{ auctions: AuctionSummary[]; status: Status }> {
  const [auctions, status] = await Promise.all([historyApi.auctions(), historyApi.status()]);
  return { auctions, status };
}

export interface TermRate {
  termDays: number;
  published: { rateTick: number; auctions: number; volume: bigint } | null;
  history: Rate[];
}

export interface RateBoard {
  lookbackSeconds: number;
  minAuctions: number;
  terms: TermRate[];
  auctions: AuctionSummary[];
}

async function publishedRate(
  client: rateFeed.Client,
  termDays: number
): Promise<TermRate["published"]> {
  const call = await patiently(() => client.term_rate({ term_days: termDays }));
  const reason = refusal(call, rateFeed.Error);
  if (reason === "ThinWindow") return null;
  if (reason !== null) throw new Error(`the ${termDays}-day term rate: ${reason}`);
  const found = call.result.unwrap();
  return { rateTick: found.rate_tick, auctions: found.auctions, volume: found.volume };
}

export async function readRates(): Promise<RateBoard> {
  const client = new rateFeed.Client({ ...options, contractId: TESTNET.contracts.rateFeed });
  const [index, auctions, published, history] = await Promise.all([
    patiently(() => client.index()),
    historyApi.auctions(),
    Promise.all(TESTNET.terms.map((termDays) => publishedRate(client, termDays))),
    Promise.all(TESTNET.terms.map((termDays) => historyApi.rates(termDays))),
  ]);
  return {
    lookbackSeconds: Number(index.result.lookback),
    minAuctions: index.result.min_auctions,
    auctions,
    terms: TESTNET.terms.map((termDays, at) => ({
      termDays,
      published: published[at] ?? null,
      history: history[at] ?? [],
    })),
  };
}

export interface SaleBoard {
  breaker: number;
  sales: Sale[];
  series: Map<number, Series>;
}

export async function readSales(): Promise<SaleBoard> {
  const client = new locker.Client({ ...options, contractId: TESTNET.contracts.locker });
  const [breaker, sales] = await Promise.all([
    patiently(() => client.sale_breaker()),
    historyApi.sales(),
  ]);
  const ids = [...new Set(sales.map((item) => item.seriesId))];
  const found = await Promise.all(ids.map((id) => historyApi.series(id)));
  return {
    breaker: breaker.result,
    sales,
    series: new Map(
      found.filter((item): item is Series => item !== null).map((item) => [item.id, item])
    ),
  };
}

export interface FeedEntry {
  key: string;
  event: string;
  ledger: number;
  closedAt: number;
  txHash: string | null;
  auction: AuctionSummary | null;
  sale: Sale | null;
}

const FEED_AUCTIONS = 12;

export async function readFeed(): Promise<{ entries: FeedEntry[]; status: Status }> {
  const [auctions, sales, status] = await Promise.all([
    historyApi.auctions(),
    historyApi.sales(),
    historyApi.status(),
  ]);
  const recent = [...auctions]
    .sort((a, b) => b.createdLedger - a.createdLedger)
    .slice(0, FEED_AUCTIONS);
  const details = await Promise.all(recent.map((item) => historyApi.auction(item.id)));
  const byId = new Map(auctions.map((item) => [item.id, item]));
  const fromAuctions = details.flatMap((detail) =>
    detail === null
      ? []
      : detail.transactions.map((tx, at) => ({
          key: `${detail.id}-${tx.txHash}-${tx.event}-${at}`,
          event: tx.event,
          ledger: tx.ledger,
          closedAt: Number(tx.closedAt),
          txHash: tx.txHash,
          auction: byId.get(detail.id) ?? null,
          sale: null,
        }))
  );
  const fromSales = sales.map((sale) => ({
    key: `sale-${sale.seriesId}-${sale.saleId}`,
    event: "SaleStarted",
    ledger: 0,
    closedAt: Number(sale.started),
    txHash: null,
    auction: byId.get(sale.seriesId) ?? null,
    sale,
  }));
  const entries = [...fromAuctions, ...fromSales].sort(
    (a, b) => b.closedAt - a.closedAt || b.ledger - a.ledger
  );
  return { entries, status };
}

export interface CetesQuote {
  cetes: bigint;
  usdc: bigint | null;
  loan: bigint;
  need: bigint;
  termDays: number;
}

export async function readCetesQuote(): Promise<CetesQuote> {
  const asset = CETES;
  if (asset === undefined) throw new Error("CETES is not in the Testnet asset list");
  const termDays = Math.min(...TESTNET.terms);
  const [cetes, price, auctions] = await Promise.all([
    quoteXlmFor(asset.code, asset.issuer, asset.decimals),
    readPrice(asset.id),
    historyApi.auctions(),
  ]);
  const latest = auctions
    .filter((item) => item.collateralToken === asset.id && item.termDays === termDays)
    .reduce<number | null>(
      (best, item) => (best === null || item.id > best ? item.id : best),
      null
    );
  if (latest === null)
    throw new Error(`no ${termDays}-day CETES auction to read the market terms from`);
  const detail = await historyApi.auction(latest);
  if (detail === null) throw new Error(`auction ${latest} could not be read`);
  const { loan, need } = smallestLoanNeed(detail.config);
  return {
    cetes,
    usdc:
      price === null ? null : collateralValue(cetes, price, asset.decimals, TESTNET.usdcDecimals),
    loan,
    need,
    termDays,
  };
}
