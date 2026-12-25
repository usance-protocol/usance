import { Kysely, PostgresDialect, sql, type Transaction } from "kysely";
import { Migrator } from "kysely/migration";
import pg from "pg";

import type { ChainEvent } from "../../domain/events.js";
import type {
  AuctionRow,
  AuctionStatus,
  CalendarRow,
  ClaimBalanceRow,
  ClaimTokenRow,
  HeldRow,
  Market,
  MarketTermsRow,
  ObligationRow,
  ObligationStatus,
  OrderRow,
  OrderStatus,
  RateRow,
  ReserveRow,
  SaleRow,
  SeriesRow,
  Side,
  SlotRow,
  VaultAccountRow,
  VaultClaimRow,
  VaultPositionRow,
  VaultQueuedRow,
  QueuedStatus,
  PositionStatus,
} from "../../domain/rows.js";
import type { Archive, ArchivedEvent, Deployment, Folder, Window } from "../../ports/archive.js";
import type { Projection } from "../../ports/projection.js";
import {
  auctionConfig,
  migrations,
  PROJECTION_TABLES,
  schedule,
  seriesParams,
  terms,
  toJson,
  type Database,
} from "@usance/store";

export class ArchiveError extends Error {
  override name = "ArchiveError";
}

const big = (value: string) => BigInt(value);
const num = (value: string) => Number(value);
const maybeBig = (value: string | null) => (value === null ? null : BigInt(value));
const maybeNum = (value: string | null) => (value === null ? null : Number(value));
const text = (value: bigint | number) => value.toString();
const maybeText = (value: bigint | number | null) => (value === null ? null : value.toString());

const AUCTION_STATUSES: readonly AuctionStatus[] = ["Open", "Cleared", "Failed", "Cancelled"];
const ORDER_STATUSES: readonly OrderStatus[] = [
  "Committed",
  "Cancelled",
  "Revealed",
  "Voided",
  "Refunded",
  "Settled",
];
const OBLIGATION_STATUSES: readonly ObligationStatus[] = ["Open", "Repaid", "Liquidated"];
const SIDES: readonly Side[] = ["Offer", "Bid"];
const QUEUED_STATUSES: readonly QueuedStatus[] = ["Queued", "Cancelled", "Committed"];
const POSITION_STATUSES: readonly PositionStatus[] = ["Open", "Collected"];

function oneOf<T extends string>(values: readonly T[], value: string): T {
  const found = values.find((candidate) => candidate === value);
  if (found === undefined) {
    throw new ArchiveError(`unexpected stored value ${value}`);
  }
  return found;
}

class PostgresProjection implements Projection {
  constructor(private readonly tx: Transaction<Database>) {}

  async auction(auctionId: number): Promise<AuctionRow | undefined> {
    const row = await this.tx
      .selectFrom("auctions")
      .selectAll()
      .where("auction_id", "=", text(auctionId))
      .executeTakeFirst();
    return (
      row && {
        auctionId: num(row.auction_id),
        config: auctionConfig.parse(row.config),
        status: oneOf(AUCTION_STATUSES, row.status),
        nextOrderId: num(row.next_order_id),
        rateTick: maybeNum(row.rate_tick),
        matched: maybeBig(row.matched),
        createdLedger: num(row.created_ledger),
      }
    );
  }

  async putAuction(row: AuctionRow) {
    const values = {
      auction_id: text(row.auctionId),
      config: JSON.stringify(auctionConfig.encode(row.config)),
      status: row.status,
      next_order_id: text(row.nextOrderId),
      rate_tick: maybeText(row.rateTick),
      matched: maybeText(row.matched),
      created_ledger: text(row.createdLedger),
    };
    await this.tx
      .insertInto("auctions")
      .values(values)
      .onConflict((oc) => oc.column("auction_id").doUpdateSet(values))
      .execute();
  }

  async order(auctionId: number, orderId: number): Promise<OrderRow | undefined> {
    const row = await this.tx
      .selectFrom("orders")
      .selectAll()
      .where("auction_id", "=", text(auctionId))
      .where("order_id", "=", text(orderId))
      .executeTakeFirst();
    return (
      row && {
        auctionId: num(row.auction_id),
        orderId: num(row.order_id),
        owner: row.owner,
        side: oneOf(SIDES, row.side),
        amount: big(row.amount),
        collateral: big(row.collateral),
        bond: big(row.bond),
        status: oneOf(ORDER_STATUSES, row.status),
        rateTick: maybeNum(row.rate_tick),
        fill: maybeBig(row.fill),
        obligation: maybeBig(row.obligation),
        fee: maybeBig(row.fee),
        bondForfeited: maybeBig(row.bond_forfeited),
        sealed: row.sealed,
      }
    );
  }

  async putOrder(row: OrderRow) {
    const values = {
      auction_id: text(row.auctionId),
      order_id: text(row.orderId),
      owner: row.owner,
      side: row.side,
      amount: text(row.amount),
      collateral: text(row.collateral),
      bond: text(row.bond),
      status: row.status,
      rate_tick: maybeText(row.rateTick),
      fill: maybeText(row.fill),
      obligation: maybeText(row.obligation),
      fee: maybeText(row.fee),
      bond_forfeited: maybeText(row.bondForfeited),
      sealed: row.sealed,
    };
    await this.tx
      .insertInto("orders")
      .values(values)
      .onConflict((oc) => oc.columns(["auction_id", "order_id"]).doUpdateSet(values))
      .execute();
  }

  async series(seriesId: number): Promise<SeriesRow | undefined> {
    const row = await this.tx
      .selectFrom("series")
      .selectAll()
      .where("series_id", "=", text(seriesId))
      .executeTakeFirst();
    return (
      row && {
        seriesId: num(row.series_id),
        claimToken: row.claim_token,
        params: seriesParams.parse(row.params),
        lent: big(row.lent),
        borrowed: big(row.borrowed),
        debt: big(row.debt),
        collected: big(row.collected),
        claims: big(row.claims),
        onSale: big(row.on_sale),
        openSales: num(row.open_sales),
        nextSaleId: num(row.next_sale_id),
        recoveredCash: big(row.recovered_cash),
        recoveredClaims: big(row.recovered_claims),
      }
    );
  }

  async putSeries(row: SeriesRow) {
    const values = {
      series_id: text(row.seriesId),
      claim_token: row.claimToken,
      params: JSON.stringify(seriesParams.encode(row.params)),
      lent: text(row.lent),
      borrowed: text(row.borrowed),
      debt: text(row.debt),
      collected: text(row.collected),
      claims: text(row.claims),
      on_sale: text(row.onSale),
      open_sales: text(row.openSales),
      next_sale_id: text(row.nextSaleId),
      recovered_cash: text(row.recoveredCash),
      recovered_claims: text(row.recoveredClaims),
    };
    await this.tx
      .insertInto("series")
      .values(values)
      .onConflict((oc) => oc.column("series_id").doUpdateSet(values))
      .execute();
  }

  async obligation(seriesId: number, borrower: string): Promise<ObligationRow | undefined> {
    const row = await this.tx
      .selectFrom("obligations")
      .selectAll()
      .where("series_id", "=", text(seriesId))
      .where("borrower", "=", borrower)
      .executeTakeFirst();
    return (
      row && {
        seriesId: num(row.series_id),
        borrower: row.borrower,
        debt: big(row.debt),
        collateral: big(row.collateral),
        status: oneOf(OBLIGATION_STATUSES, row.status),
      }
    );
  }

  async putObligation(row: ObligationRow) {
    const values = {
      series_id: text(row.seriesId),
      borrower: row.borrower,
      debt: text(row.debt),
      collateral: text(row.collateral),
      status: row.status,
    };
    await this.tx
      .insertInto("obligations")
      .values(values)
      .onConflict((oc) => oc.columns(["series_id", "borrower"]).doUpdateSet(values))
      .execute();
  }

  async sale(seriesId: number, saleId: number): Promise<SaleRow | undefined> {
    const row = await this.tx
      .selectFrom("sales")
      .selectAll()
      .where("series_id", "=", text(seriesId))
      .where("sale_id", "=", text(saleId))
      .executeTakeFirst();
    return (
      row && {
        seriesId: num(row.series_id),
        saleId: num(row.sale_id),
        borrower: row.borrower,
        starter: row.starter,
        debt: big(row.debt),
        target: big(row.target),
        starterShare: big(row.starter_share),
        lot: big(row.lot),
        top: big(row.top),
        started: big(row.started),
        open: row.open,
        surplus: maybeBig(row.surplus),
        shortfall: maybeBig(row.shortfall),
      }
    );
  }

  async putSale(row: SaleRow) {
    const values = {
      series_id: text(row.seriesId),
      sale_id: text(row.saleId),
      borrower: row.borrower,
      starter: row.starter,
      debt: text(row.debt),
      target: text(row.target),
      starter_share: text(row.starterShare),
      lot: text(row.lot),
      top: text(row.top),
      started: text(row.started),
      open: row.open,
      surplus: maybeText(row.surplus),
      shortfall: maybeText(row.shortfall),
    };
    await this.tx
      .insertInto("sales")
      .values(values)
      .onConflict((oc) => oc.columns(["series_id", "sale_id"]).doUpdateSet(values))
      .execute();
  }

  async claimBalance(seriesId: number, holder: string): Promise<ClaimBalanceRow | undefined> {
    const row = await this.tx
      .selectFrom("claim_balances")
      .selectAll()
      .where("series_id", "=", text(seriesId))
      .where("holder", "=", holder)
      .executeTakeFirst();
    return row && { seriesId: num(row.series_id), holder: row.holder, balance: big(row.balance) };
  }

  async putClaimBalance(row: ClaimBalanceRow) {
    const values = {
      series_id: text(row.seriesId),
      holder: row.holder,
      balance: text(row.balance),
    };
    await this.tx
      .insertInto("claim_balances")
      .values(values)
      .onConflict((oc) => oc.columns(["series_id", "holder"]).doUpdateSet(values))
      .execute();
  }

  async held(market: Market, token: string, owner: string): Promise<HeldRow | undefined> {
    const row = await this.tx
      .selectFrom("held")
      .selectAll()
      .where("market", "=", market)
      .where("token", "=", token)
      .where("owner", "=", owner)
      .executeTakeFirst();
    return row && { market, token: row.token, owner: row.owner, amount: big(row.amount) };
  }

  async putHeld(row: HeldRow) {
    const values = {
      market: row.market,
      token: row.token,
      owner: row.owner,
      amount: text(row.amount),
    };
    await this.tx
      .insertInto("held")
      .values(values)
      .onConflict((oc) => oc.columns(["market", "token", "owner"]).doUpdateSet(values))
      .execute();
  }

  async reserve(market: Market, token: string): Promise<ReserveRow | undefined> {
    const row = await this.tx
      .selectFrom("reserves")
      .selectAll()
      .where("market", "=", market)
      .where("token", "=", token)
      .executeTakeFirst();
    return row && { market, token: row.token, amount: big(row.amount) };
  }

  async putReserve(row: ReserveRow) {
    const values = { market: row.market, token: row.token, amount: text(row.amount) };
    await this.tx
      .insertInto("reserves")
      .values(values)
      .onConflict((oc) => oc.columns(["market", "token"]).doUpdateSet(values))
      .execute();
  }

  async addRate(row: RateRow) {
    await this.tx
      .insertInto("rates")
      .values({
        term_days: text(row.termDays),
        auction_id: text(row.auctionId),
        rate_tick: text(row.rateTick),
        matched: text(row.matched),
        reveal_end: text(row.revealEnd),
        ledger: text(row.ledger),
      })
      .execute();
  }

  async marketTerms(
    purchase: string,
    collateral: string,
    termDays: number
  ): Promise<MarketTermsRow | undefined> {
    const row = await this.tx
      .selectFrom("market_terms")
      .selectAll()
      .where("purchase", "=", purchase)
      .where("collateral", "=", collateral)
      .where("term_days", "=", text(termDays))
      .executeTakeFirst();
    return (
      row && {
        purchase: row.purchase,
        collateral: row.collateral,
        termDays: num(row.term_days),
        terms: terms.parse(row.terms),
        paused: row.paused,
      }
    );
  }

  async putMarketTerms(row: MarketTermsRow) {
    const values = {
      purchase: row.purchase,
      collateral: row.collateral,
      term_days: text(row.termDays),
      terms: JSON.stringify(terms.encode(row.terms)),
      paused: row.paused,
    };
    await this.tx
      .insertInto("market_terms")
      .values(values)
      .onConflict((oc) => oc.columns(["purchase", "collateral", "term_days"]).doUpdateSet(values))
      .execute();
  }

  async calendar(scheduleId: number): Promise<CalendarRow | undefined> {
    const row = await this.tx
      .selectFrom("calendars")
      .selectAll()
      .where("schedule_id", "=", text(scheduleId))
      .executeTakeFirst();
    return (
      row && {
        scheduleId: num(row.schedule_id),
        schedule: schedule.parse(row.schedule),
        ended: row.ended,
      }
    );
  }

  async putCalendar(row: CalendarRow) {
    const values = {
      schedule_id: text(row.scheduleId),
      schedule: JSON.stringify(schedule.encode(row.schedule)),
      ended: row.ended,
    };
    await this.tx
      .insertInto("calendars")
      .values(values)
      .onConflict((oc) => oc.column("schedule_id").doUpdateSet(values))
      .execute();
  }

  async slot(scheduleId: number, slot: number): Promise<SlotRow | undefined> {
    const row = await this.tx
      .selectFrom("calendar_slots")
      .selectAll()
      .where("schedule_id", "=", text(scheduleId))
      .where("slot", "=", text(slot))
      .executeTakeFirst();
    return (
      row && {
        scheduleId: num(row.schedule_id),
        slot: num(row.slot),
        auctionId: num(row.auction_id),
      }
    );
  }

  async addSlot(row: SlotRow) {
    await this.tx
      .insertInto("calendar_slots")
      .values({
        schedule_id: text(row.scheduleId),
        slot: text(row.slot),
        auction_id: text(row.auctionId),
      })
      .execute();
  }

  async vaultAccount(lender: string): Promise<VaultAccountRow | undefined> {
    const row = await this.tx
      .selectFrom("vault_accounts")
      .selectAll()
      .where("lender", "=", lender)
      .executeTakeFirst();
    return row && { lender: row.lender, bTokens: big(row.b_tokens), blndPaid: big(row.blnd_paid) };
  }

  async putVaultAccount(row: VaultAccountRow) {
    const values = {
      lender: row.lender,
      b_tokens: text(row.bTokens),
      blnd_paid: text(row.blndPaid),
    };
    await this.tx
      .insertInto("vault_accounts")
      .values(values)
      .onConflict((oc) => oc.column("lender").doUpdateSet(values))
      .execute();
  }

  async queuedOpen(
    lender: string,
    scheduleId: number,
    slot: number
  ): Promise<VaultQueuedRow | undefined> {
    const row = await this.tx
      .selectFrom("vault_queued")
      .selectAll()
      .where("lender", "=", lender)
      .where("schedule_id", "=", text(scheduleId))
      .where("slot", "=", text(slot))
      .where("status", "=", "Queued")
      .executeTakeFirst();
    return (
      row && {
        queuedEvent: row.queued_event,
        lender: row.lender,
        scheduleId: num(row.schedule_id),
        slot: num(row.slot),
        amount: big(row.amount),
        status: oneOf(QUEUED_STATUSES, row.status),
        auctionId: maybeNum(row.auction_id),
        orderId: maybeNum(row.order_id),
      }
    );
  }

  async putQueued(row: VaultQueuedRow) {
    const values = {
      queued_event: row.queuedEvent,
      lender: row.lender,
      schedule_id: text(row.scheduleId),
      slot: text(row.slot),
      amount: text(row.amount),
      status: row.status,
      auction_id: maybeText(row.auctionId),
      order_id: maybeText(row.orderId),
    };
    await this.tx
      .insertInto("vault_queued")
      .values(values)
      .onConflict((oc) => oc.column("queued_event").doUpdateSet(values))
      .execute();
  }

  async vaultPosition(auctionId: number, orderId: number): Promise<VaultPositionRow | undefined> {
    const row = await this.tx
      .selectFrom("vault_positions")
      .selectAll()
      .where("auction_id", "=", text(auctionId))
      .where("order_id", "=", text(orderId))
      .executeTakeFirst();
    return (
      row && {
        auctionId: num(row.auction_id),
        orderId: num(row.order_id),
        lender: row.lender,
        amount: big(row.amount),
        bond: big(row.bond),
        status: oneOf(POSITION_STATUSES, row.status),
        cash: maybeBig(row.cash),
        claims: maybeBig(row.claims),
      }
    );
  }

  async putVaultPosition(row: VaultPositionRow) {
    const values = {
      auction_id: text(row.auctionId),
      order_id: text(row.orderId),
      lender: row.lender,
      amount: text(row.amount),
      bond: text(row.bond),
      status: row.status,
      cash: maybeText(row.cash),
      claims: maybeText(row.claims),
    };
    await this.tx
      .insertInto("vault_positions")
      .values(values)
      .onConflict((oc) => oc.columns(["auction_id", "order_id"]).doUpdateSet(values))
      .execute();
  }

  async vaultClaim(lender: string, seriesId: number): Promise<VaultClaimRow | undefined> {
    const row = await this.tx
      .selectFrom("vault_claims")
      .selectAll()
      .where("lender", "=", lender)
      .where("series_id", "=", text(seriesId))
      .executeTakeFirst();
    return row && { lender: row.lender, seriesId: num(row.series_id), claims: big(row.claims) };
  }

  async putVaultClaim(row: VaultClaimRow) {
    const values = { lender: row.lender, series_id: text(row.seriesId), claims: text(row.claims) };
    await this.tx
      .insertInto("vault_claims")
      .values(values)
      .onConflict((oc) => oc.columns(["lender", "series_id"]).doUpdateSet(values))
      .execute();
  }

  async claimToken(contract: string): Promise<ClaimTokenRow | undefined> {
    const row = await this.tx
      .selectFrom("claim_tokens")
      .selectAll()
      .where("contract", "=", contract)
      .executeTakeFirst();
    return row && { contract: row.contract, seriesId: num(row.series_id), addedBy: row.added_by };
  }

  async addClaimToken(row: ClaimTokenRow) {
    await this.tx
      .insertInto("claim_tokens")
      .values({ contract: row.contract, series_id: text(row.seriesId), added_by: row.addedBy })
      .execute();
  }
}

function archived(row: Database["events"]): Omit<ArchivedEvent, "decoded"> {
  if (!isSource(row.source)) {
    throw new ArchiveError(`unexpected stored source ${row.source}`);
  }
  return {
    id: row.id,
    ledger: num(row.ledger),
    closedAt: big(row.closed_at),
    txHash: row.tx_hash,
    contract: row.contract,
    source: row.source,
    topics: row.topics,
    value: row.value,
  };
}

const SOURCES = ["auction", "locker", "claim", "rateFeed", "oracleGuard", "timelock"] as const;

function isSource(value: string): value is ArchivedEvent["source"] {
  return SOURCES.some((source) => source === value);
}

export class PostgresArchive implements Archive {
  private constructor(private readonly db: Kysely<Database>) {}

  static async connect(connectionString: string): Promise<PostgresArchive> {
    const db = new Kysely<Database>({
      dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString, max: 4 }) }),
    });
    const { error } = await new Migrator({ db, provider: migrations }).migrateToLatest();
    if (error !== undefined) {
      await db.destroy();
      throw new ArchiveError("the database migration failed", { cause: error });
    }
    return new PostgresArchive(db);
  }

  async close() {
    await this.db.destroy();
  }

  async open(deployment: Deployment, firstLedger: number): Promise<number> {
    const wanted = JSON.stringify({
      network: deployment.network,
      contracts: Object.fromEntries(Object.entries(deployment.contracts).sort()),
    });
    return this.db.transaction().execute(async (tx) => {
      await sql`lock table meta in exclusive mode`.execute(tx);
      const stored = await tx
        .selectFrom("meta")
        .select("value")
        .where("key", "=", "deployment")
        .executeTakeFirst();
      if (stored === undefined) {
        await tx.insertInto("meta").values({ key: "deployment", value: wanted }).execute();
        await tx
          .insertInto("position")
          .values({ id: 1, next_ledger: text(firstLedger) })
          .execute();
        return firstLedger;
      }
      if (stored.value !== wanted) {
        throw new ArchiveError(
          "this database was built for another network or deployment; refusing to mix them"
        );
      }
      const position = await tx
        .selectFrom("position")
        .select("next_ledger")
        .executeTakeFirstOrThrow();
      return num(position.next_ledger);
    });
  }

  async claimTokens(): Promise<string[]> {
    const rows = await this.db
      .selectFrom("claim_tokens")
      .select("contract")
      .orderBy("series_id")
      .execute();
    return rows.map((row) => row.contract);
  }

  async commit(window: Window, folder: Folder): Promise<ArchivedEvent[]> {
    const events = [...window.events].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return this.db.transaction().execute(async (tx) => {
      const position = await tx
        .selectFrom("position")
        .select("next_ledger")
        .forUpdate()
        .executeTakeFirstOrThrow();
      const from = num(position.next_ledger);
      if (window.next < from) {
        throw new ArchiveError(`window ends at ${window.next}, behind the position ${from}`);
      }
      const inserted: ArchivedEvent[] = [];
      const projection = new PostgresProjection(tx);
      for (const event of events) {
        if (event.ledger >= window.next) {
          throw new ArchiveError(`event ${event.id} lies outside the window`);
        }
        const added = await tx
          .insertInto("events")
          .values({
            id: event.id,
            ledger: text(event.ledger),
            closed_at: text(event.closedAt),
            tx_hash: event.txHash,
            contract: event.contract,
            source: event.source,
            name: event.decoded ? event.decoded.decoded.event.name : null,
            topics: event.topics,
            value: event.value,
            data: event.decoded ? JSON.stringify(toJson(event.decoded.decoded.event.data)) : null,
          })
          .onConflict((oc) => oc.column("id").doNothing())
          .returning("id")
          .executeTakeFirst();
        if (added === undefined) {
          continue;
        }
        inserted.push(event);
        if (event.decoded) {
          await folder(projection, event.decoded);
        }
      }
      await tx
        .updateTable("position")
        .set({ next_ledger: text(window.next) })
        .execute();
      return inserted;
    });
  }

  async rebuild(
    decode: (event: ArchivedEvent) => ChainEvent | undefined,
    folder: Folder
  ): Promise<number> {
    return this.db.transaction().execute(async (tx) => {
      await sql`lock table position in exclusive mode`.execute(tx);
      await sql`truncate ${sql.join(PROJECTION_TABLES.map((table) => sql.table(table)))}`.execute(
        tx
      );
      const projection = new PostgresProjection(tx);
      const rows = await tx.selectFrom("events").selectAll().orderBy("id").execute();
      let folded = 0;
      for (const row of rows) {
        const event = archived(row);
        const decoded = decode({ ...event, decoded: undefined });
        if (decoded === undefined) {
          continue;
        }
        await folder(projection, decoded);
        folded += 1;
      }
      return folded;
    });
  }

  async snapshot(): Promise<Record<string, unknown[]>> {
    const tables: Record<string, unknown[]> = {};
    for (const table of PROJECTION_TABLES) {
      const result = await sql<
        Record<string, unknown>
      >`select * from ${sql.table(table)} order by 1, 2`.execute(this.db);
      tables[table] = result.rows;
    }
    return tables;
  }

  async projection<T>(read: (projection: Projection) => Promise<T>): Promise<T> {
    return this.db.transaction().execute((tx) => read(new PostgresProjection(tx)));
  }
}
