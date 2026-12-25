import {
  auctionConfig,
  schedule as scheduleCodec,
  seriesParams,
  terms as termsCodec,
  toJson,
  type Database,
} from "@usance/store";
import { Kysely, PostgresDialect, sql, type Selectable } from "kysely";
import pg from "pg";
import { z } from "zod";

import {
  config as configShape,
  params as paramsShape,
  schedule as scheduleShape,
  terms as termsShape,
  type Account,
  type AuctionDetail,
  type AuctionStatus,
  type AuctionSummary,
  type Calendar,
  type Market,
  type Order,
  type Page,
  type Rate,
  type Sale,
  type Series,
  type Status,
  type VaultClaim,
  type VaultLender,
  type VaultQueued,
} from "../domain/schemas.js";
import type { PageRequest, Reads } from "../ports/reads.js";

const DEPLOYMENT = z.object({ network: z.string(), contracts: z.record(z.string(), z.string()) });

export const READ_ONLY_OPTIONS = "-c default_transaction_read_only=on -c statement_timeout=2000";

const num = (value: string) => Number(value);
const maybe = (value: string | null) => (value === null ? null : Number(value));

function wire<T>(
  decode: { parse(value: unknown): unknown },
  shape: { parse(value: unknown): T },
  raw: unknown
): T {
  return shape.parse(toJson(decode.parse(raw)));
}

function paged<T>(rows: T[], limit: number, key: (row: T) => string): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items, next: rows.length > limit && last !== undefined ? key(last) : null };
}

function summary(row: Selectable<Database["auctions"]>): AuctionSummary {
  const config = auctionConfig.parse(row.config);
  const status = row.status;
  if (status !== "Open" && status !== "Cleared" && status !== "Failed" && status !== "Cancelled") {
    throw new Error(`auction ${row.auction_id} has an unknown status ${status}`);
  }
  return {
    id: num(row.auction_id),
    status,
    termDays: config.term_days,
    purchaseToken: config.purchase_token,
    collateralToken: config.collateral_token,
    commitStart: config.commit_start.toString(),
    commitEnd: config.commit_end.toString(),
    revealEnd: config.reveal_end.toString(),
    rateTick: maybe(row.rate_tick),
    matched: row.matched,
    createdLedger: num(row.created_ledger),
  };
}

function order(row: Selectable<Database["orders"]>): Order {
  if (row.side !== "Offer" && row.side !== "Bid") {
    throw new Error(
      `order ${row.auction_id}/${row.owner}/${row.commitment} has an unknown side ${row.side}`
    );
  }
  return {
    auctionId: num(row.auction_id),
    owner: row.owner,
    commitment: row.commitment,
    side: row.side,
    amount: row.amount,
    collateral: row.collateral,
    bond: row.bond,
    status: row.status,
    rateTick: maybe(row.rate_tick),
    fill: row.fill,
    obligation: row.obligation,
    fee: row.fee,
    bondForfeited: row.bond_forfeited,
    sealed: row.sealed,
  };
}

function sale(row: Selectable<Database["sales"]>): Sale {
  return {
    seriesId: num(row.series_id),
    saleId: num(row.sale_id),
    borrower: row.borrower,
    starter: row.starter,
    debt: row.debt,
    target: row.target,
    starterShare: row.starter_share,
    lot: row.lot,
    top: row.top,
    started: row.started,
    open: row.open,
    surplus: row.surplus,
    shortfall: row.shortfall,
  };
}

export class PostgresReads implements Reads {
  readonly #db: Kysely<Database>;

  constructor(databaseUrl: string) {
    this.#db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: new pg.Pool({ connectionString: databaseUrl, options: READ_ONLY_OPTIONS, max: 10 }),
      }),
    });
  }

  get database(): Kysely<Database> {
    return this.#db;
  }

  async close(): Promise<void> {
    await this.#db.destroy();
  }

  async alive(): Promise<boolean> {
    const row = await sql<{ ok: number }>`select 1 as ok`.execute(this.#db);
    return row.rows[0]?.ok === 1;
  }

  async auctions(
    request: PageRequest & { status?: AuctionStatus | undefined }
  ): Promise<Page<AuctionSummary>> {
    let query = this.#db
      .selectFrom("auctions")
      .selectAll()
      .orderBy("auction_id", "desc")
      .limit(request.limit + 1);
    if (request.status !== undefined) {
      query = query.where("status", "=", request.status);
    }
    if (request.cursor !== undefined) {
      query = query.where("auction_id", "<", request.cursor);
    }
    const rows = (await query.execute()).map(summary);
    return paged(rows, request.limit, (row) => String(row.id));
  }

  async auction(id: number): Promise<AuctionDetail | null> {
    const row = await this.#db
      .selectFrom("auctions")
      .selectAll()
      .where("auction_id", "=", String(id))
      .executeTakeFirst();
    if (row === undefined) {
      return null;
    }
    const orders = await this.#db
      .selectFrom("orders")
      .selectAll()
      .where("auction_id", "=", String(id))
      .orderBy("owner")
      .orderBy("commitment")
      .execute();
    const events = await this.#db
      .selectFrom("events")
      .select(["id", "name", "tx_hash", "ledger", "closed_at"])
      .where("source", "=", "auction")
      .where(sql<string>`data ->> 'auction_id'`, "=", String(id))
      .orderBy("id")
      .execute();
    return {
      ...summary(row),
      config: wire(auctionConfig, configShape, row.config),
      orders: orders.map(order),
      transactions: events.map((event) => ({
        event: event.name ?? "unknown",
        txHash: event.tx_hash,
        ledger: num(event.ledger),
        closedAt: event.closed_at,
      })),
    };
  }

  async rates(termDays: number, request: PageRequest): Promise<Page<Rate>> {
    let query = this.#db
      .selectFrom("rates")
      .selectAll()
      .where("term_days", "=", String(termDays))
      .orderBy("auction_id", "desc")
      .limit(request.limit + 1);
    if (request.cursor !== undefined) {
      query = query.where("auction_id", "<", request.cursor);
    }
    const rows = (await query.execute()).map((row) => ({
      auctionId: num(row.auction_id),
      rateTick: num(row.rate_tick),
      matched: row.matched,
      revealEnd: row.reveal_end,
      ledger: num(row.ledger),
    }));
    return paged(rows, request.limit, (row) => String(row.auctionId));
  }

  async account(address: string): Promise<Account> {
    const [orders, claims, obligations, held] = await Promise.all([
      this.#db
        .selectFrom("orders")
        .selectAll()
        .where("owner", "=", address)
        .orderBy("auction_id")
        .orderBy("commitment")
        .execute(),
      this.#db
        .selectFrom("claim_balances")
        .innerJoin("series", "series.series_id", "claim_balances.series_id")
        .select(["claim_balances.series_id", "series.claim_token", "claim_balances.balance"])
        .where("claim_balances.holder", "=", address)
        .orderBy("claim_balances.series_id")
        .execute(),
      this.#db
        .selectFrom("obligations")
        .selectAll()
        .where("borrower", "=", address)
        .orderBy("series_id")
        .execute(),
      this.#db
        .selectFrom("held")
        .selectAll()
        .where("owner", "=", address)
        .orderBy("market")
        .orderBy("token")
        .execute(),
    ]);
    return {
      address,
      orders: orders.map(order),
      claims: claims.map((row) => ({
        seriesId: num(row.series_id),
        claimToken: row.claim_token,
        balance: row.balance,
      })),
      obligations: obligations.map((row) => ({
        seriesId: num(row.series_id),
        debt: row.debt,
        collateral: row.collateral,
        status: row.status,
      })),
      held: held.map((row) => ({ market: row.market, token: row.token, amount: row.amount })),
    };
  }

  async series(id: number): Promise<Series | null> {
    const row = await this.#db
      .selectFrom("series")
      .selectAll()
      .where("series_id", "=", String(id))
      .executeTakeFirst();
    if (row === undefined) {
      return null;
    }
    const sales = await this.#db
      .selectFrom("sales")
      .selectAll()
      .where("series_id", "=", String(id))
      .orderBy("sale_id")
      .execute();
    return {
      id: num(row.series_id),
      claimToken: row.claim_token,
      params: wire(seriesParams, paramsShape, row.params),
      lent: row.lent,
      borrowed: row.borrowed,
      debt: row.debt,
      collected: row.collected,
      claims: row.claims,
      onSale: row.on_sale,
      openSales: num(row.open_sales),
      nextSaleId: num(row.next_sale_id),
      recoveredCash: row.recovered_cash,
      recoveredClaims: row.recovered_claims,
      sales: sales.map(sale),
    };
  }

  async sales(request: PageRequest & { open?: boolean | undefined }): Promise<Page<Sale>> {
    let query = this.#db
      .selectFrom("sales")
      .selectAll()
      .orderBy("series_id", "desc")
      .orderBy("sale_id", "desc")
      .limit(request.limit + 1);
    if (request.open !== undefined) {
      query = query.where("open", "=", request.open);
    }
    if (request.cursor !== undefined) {
      const [seriesId, saleId = "0"] = request.cursor.split(":");
      query = query.where((eb) =>
        eb.or([
          eb("series_id", "<", seriesId ?? "0"),
          eb.and([eb("series_id", "=", seriesId ?? "0"), eb("sale_id", "<", saleId)]),
        ])
      );
    }
    const rows = (await query.execute()).map(sale);
    return paged(rows, request.limit, (row) => `${row.seriesId}:${row.saleId}`);
  }

  async vaultQueued(
    request: PageRequest & { scheduleId: number; slot: number }
  ): Promise<Page<VaultQueued>> {
    let query = this.#db
      .selectFrom("vault_queued")
      .selectAll()
      .where("status", "=", "Queued")
      .where("schedule_id", "=", String(request.scheduleId))
      .where("slot", "=", String(request.slot))
      .orderBy("queued_event")
      .limit(request.limit + 1);
    if (request.cursor !== undefined) {
      query = query.where("queued_event", ">", request.cursor);
    }
    const rows = (await query.execute()).map((row) => ({
      queuedEvent: row.queued_event,
      lender: row.lender,
      scheduleId: num(row.schedule_id),
      slot: num(row.slot),
      amount: row.amount,
    }));
    return paged(rows, request.limit, (row) => row.queuedEvent);
  }

  async vaultClaims(request: PageRequest & { seriesId: number }): Promise<Page<VaultClaim>> {
    let query = this.#db
      .selectFrom("vault_claims")
      .selectAll()
      .where("series_id", "=", String(request.seriesId))
      .where("claims", ">", "0")
      .orderBy("lender")
      .limit(request.limit + 1);
    if (request.cursor !== undefined) {
      query = query.where("lender", ">", request.cursor);
    }
    const rows = (await query.execute()).map((row) => ({
      lender: row.lender,
      seriesId: num(row.series_id),
      claims: row.claims,
    }));
    return paged(rows, request.limit, (row) => row.lender);
  }

  async vaultLender(address: string): Promise<VaultLender> {
    const [account, queued, positions, claims] = await Promise.all([
      this.#db
        .selectFrom("vault_accounts")
        .selectAll()
        .where("lender", "=", address)
        .executeTakeFirst(),
      this.#db
        .selectFrom("vault_queued")
        .selectAll()
        .where("lender", "=", address)
        .where("status", "=", "Queued")
        .orderBy("schedule_id")
        .orderBy("slot")
        .execute(),
      this.#db
        .selectFrom("vault_positions")
        .selectAll()
        .where("lender", "=", address)
        .where("status", "=", "Open")
        .orderBy("auction_id")
        .orderBy("commitment")
        .execute(),
      this.#db
        .selectFrom("vault_claims")
        .selectAll()
        .where("lender", "=", address)
        .where("claims", ">", "0")
        .orderBy("series_id")
        .execute(),
    ]);
    return {
      address,
      bTokens: account?.b_tokens ?? "0",
      blndPaid: account?.blnd_paid ?? "0",
      queued: queued.map((row) => ({
        queuedEvent: row.queued_event,
        lender: row.lender,
        scheduleId: num(row.schedule_id),
        slot: num(row.slot),
        amount: row.amount,
      })),
      positions: positions.map((row) => ({
        auctionId: num(row.auction_id),
        commitment: row.commitment,
        amount: row.amount,
        bond: row.bond,
      })),
      claims: claims.map((row) => ({ seriesId: num(row.series_id), claims: row.claims })),
    };
  }

  async calendars(): Promise<Calendar[]> {
    const [calendars, slots] = await Promise.all([
      this.#db.selectFrom("calendars").selectAll().orderBy("schedule_id").execute(),
      this.#db
        .selectFrom("calendar_slots")
        .selectAll()
        .orderBy("schedule_id")
        .orderBy("slot")
        .execute(),
    ]);
    return calendars.map((row) => ({
      scheduleId: num(row.schedule_id),
      schedule: wire(scheduleCodec, scheduleShape, row.schedule),
      ended: row.ended,
      opened: slots
        .filter((slot) => slot.schedule_id === row.schedule_id)
        .map((slot) => ({ slot: num(slot.slot), auctionId: num(slot.auction_id) })),
    }));
  }

  async markets(): Promise<Market[]> {
    const rows = await this.#db
      .selectFrom("market_terms")
      .selectAll()
      .orderBy("purchase")
      .orderBy("collateral")
      .orderBy("term_days")
      .execute();
    return rows.map((row) => ({
      purchase: row.purchase,
      collateral: row.collateral,
      termDays: num(row.term_days),
      terms: wire(termsCodec, termsShape, row.terms),
      paused: row.paused,
    }));
  }

  async status(): Promise<Status> {
    const [stored, position] = await Promise.all([
      this.#db
        .selectFrom("meta")
        .select("value")
        .where("key", "=", "deployment")
        .executeTakeFirst(),
      this.#db.selectFrom("position").select("next_ledger").executeTakeFirst(),
    ]);
    const deployment = stored === undefined ? null : DEPLOYMENT.parse(JSON.parse(stored.value));
    return {
      network: deployment?.network ?? null,
      contracts: deployment?.contracts ?? {},
      nextLedger: position === undefined ? null : num(position.next_ledger),
    };
  }
}
