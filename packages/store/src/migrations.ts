import { sql, type Kysely } from "kysely";
import type { Migration, MigrationProvider } from "kysely/migration";

const AMOUNT = "numeric(39, 0)";
const U64 = "numeric(20, 0)";

const initial: Migration = {
  async up(db: Kysely<unknown>) {
    await db.schema
      .createTable("events")
      .addColumn("id", "text", (c) => c.primaryKey())
      .addColumn("ledger", "bigint", (c) => c.notNull())
      .addColumn("closed_at", sql.raw(U64), (c) => c.notNull())
      .addColumn("tx_hash", "text", (c) => c.notNull())
      .addColumn("contract", "text", (c) => c.notNull())
      .addColumn("source", "text", (c) => c.notNull())
      .addColumn("name", "text")
      .addColumn("topics", sql`text[]`, (c) => c.notNull())
      .addColumn("value", "text", (c) => c.notNull())
      .addColumn("data", "jsonb")
      .execute();
    await db.schema.createIndex("events_ledger").on("events").column("ledger").execute();
    await db.schema
      .createIndex("events_contract_name")
      .on("events")
      .columns(["contract", "name"])
      .execute();
    await db.schema
      .createTable("meta")
      .addColumn("key", "text", (c) => c.primaryKey())
      .addColumn("value", "text", (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("position")
      .addColumn("id", "integer", (c) => c.primaryKey().check(sql`id = 1`))
      .addColumn("next_ledger", "bigint", (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("auctions")
      .addColumn("auction_id", "bigint", (c) => c.primaryKey())
      .addColumn("config", "jsonb", (c) => c.notNull())
      .addColumn("status", "text", (c) => c.notNull())
      .addColumn("next_order_id", "bigint", (c) => c.notNull())
      .addColumn("rate_tick", "bigint")
      .addColumn("matched", sql.raw(AMOUNT))
      .addColumn("created_ledger", "bigint", (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("orders")
      .addColumn("auction_id", "bigint", (c) => c.notNull())
      .addColumn("order_id", "bigint", (c) => c.notNull())
      .addColumn("owner", "text", (c) => c.notNull())
      .addColumn("side", "text", (c) => c.notNull())
      .addColumn("amount", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("collateral", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("bond", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("status", "text", (c) => c.notNull())
      .addColumn("rate_tick", "bigint")
      .addColumn("fill", sql.raw(AMOUNT))
      .addColumn("obligation", sql.raw(AMOUNT))
      .addColumn("fee", sql.raw(AMOUNT))
      .addColumn("bond_forfeited", sql.raw(AMOUNT))
      .addPrimaryKeyConstraint("orders_pk", ["auction_id", "order_id"])
      .execute();
    await db.schema.createIndex("orders_owner").on("orders").column("owner").execute();
    await db.schema
      .createTable("series")
      .addColumn("series_id", "bigint", (c) => c.primaryKey())
      .addColumn("claim_token", "text", (c) => c.notNull().unique())
      .addColumn("params", "jsonb", (c) => c.notNull())
      .addColumn("lent", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("borrowed", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("debt", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("collected", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("claims", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("on_sale", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("open_sales", "bigint", (c) => c.notNull())
      .addColumn("next_sale_id", "bigint", (c) => c.notNull())
      .addColumn("recovered_cash", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("recovered_claims", sql.raw(AMOUNT), (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("obligations")
      .addColumn("series_id", "bigint", (c) => c.notNull())
      .addColumn("borrower", "text", (c) => c.notNull())
      .addColumn("debt", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("collateral", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("status", "text", (c) => c.notNull())
      .addPrimaryKeyConstraint("obligations_pk", ["series_id", "borrower"])
      .execute();
    await db.schema
      .createTable("sales")
      .addColumn("series_id", "bigint", (c) => c.notNull())
      .addColumn("sale_id", "bigint", (c) => c.notNull())
      .addColumn("borrower", "text", (c) => c.notNull())
      .addColumn("starter", "text", (c) => c.notNull())
      .addColumn("debt", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("target", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("starter_share", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("lot", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("top", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("started", sql.raw(U64), (c) => c.notNull())
      .addColumn("open", "boolean", (c) => c.notNull())
      .addColumn("surplus", sql.raw(AMOUNT))
      .addColumn("shortfall", sql.raw(AMOUNT))
      .addPrimaryKeyConstraint("sales_pk", ["series_id", "sale_id"])
      .execute();
    await db.schema
      .createTable("claim_balances")
      .addColumn("series_id", "bigint", (c) => c.notNull())
      .addColumn("holder", "text", (c) => c.notNull())
      .addColumn("balance", sql.raw(AMOUNT), (c) => c.notNull().check(sql`balance >= 0`))
      .addPrimaryKeyConstraint("claim_balances_pk", ["series_id", "holder"])
      .execute();
    await db.schema
      .createTable("held")
      .addColumn("market", "text", (c) => c.notNull())
      .addColumn("token", "text", (c) => c.notNull())
      .addColumn("owner", "text", (c) => c.notNull())
      .addColumn("amount", sql.raw(AMOUNT), (c) => c.notNull())
      .addPrimaryKeyConstraint("held_pk", ["market", "token", "owner"])
      .execute();
    await db.schema
      .createTable("reserves")
      .addColumn("market", "text", (c) => c.notNull())
      .addColumn("token", "text", (c) => c.notNull())
      .addColumn("amount", sql.raw(AMOUNT), (c) => c.notNull())
      .addPrimaryKeyConstraint("reserves_pk", ["market", "token"])
      .execute();
    await db.schema
      .createTable("rates")
      .addColumn("term_days", "bigint", (c) => c.notNull())
      .addColumn("auction_id", "bigint", (c) => c.notNull())
      .addColumn("rate_tick", "bigint", (c) => c.notNull())
      .addColumn("matched", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("reveal_end", sql.raw(U64), (c) => c.notNull())
      .addColumn("ledger", "bigint", (c) => c.notNull())
      .addPrimaryKeyConstraint("rates_pk", ["term_days", "auction_id"])
      .execute();
    await db.schema
      .createTable("claim_tokens")
      .addColumn("contract", "text", (c) => c.primaryKey())
      .addColumn("series_id", "bigint", (c) => c.notNull().unique())
      .addColumn("added_by", "text", (c) => c.notNull().references("events.id"))
      .execute();
  },
};

const calendar: Migration = {
  async up(db: Kysely<unknown>) {
    await db.schema
      .createTable("market_terms")
      .addColumn("purchase", "text", (c) => c.notNull())
      .addColumn("collateral", "text", (c) => c.notNull())
      .addColumn("term_days", "bigint", (c) => c.notNull())
      .addColumn("terms", "jsonb", (c) => c.notNull())
      .addColumn("paused", "boolean", (c) => c.notNull())
      .addPrimaryKeyConstraint("market_terms_pk", ["purchase", "collateral", "term_days"])
      .execute();
    await db.schema
      .createTable("calendars")
      .addColumn("schedule_id", "bigint", (c) => c.primaryKey())
      .addColumn("schedule", "jsonb", (c) => c.notNull())
      .addColumn("ended", "boolean", (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("calendar_slots")
      .addColumn("schedule_id", "bigint", (c) => c.notNull())
      .addColumn("slot", "bigint", (c) => c.notNull())
      .addColumn("auction_id", "bigint", (c) => c.notNull().unique())
      .addPrimaryKeyConstraint("calendar_slots_pk", ["schedule_id", "slot"])
      .execute();
  },
};

const reads: Migration = {
  async up(db: Kysely<unknown>) {
    await db.schema
      .createIndex("auctions_status")
      .on("auctions")
      .columns(["status", "auction_id"])
      .execute();
    await db.schema
      .createIndex("obligations_borrower")
      .on("obligations")
      .column("borrower")
      .execute();
    await db.schema
      .createIndex("claim_balances_holder")
      .on("claim_balances")
      .column("holder")
      .execute();
    await db.schema.createIndex("held_owner").on("held").column("owner").execute();
    await db.schema
      .createIndex("sales_open")
      .on("sales")
      .columns(["open", "series_id", "sale_id"])
      .execute();
    await db.schema
      .createIndex("events_auction_id")
      .on("events")
      .expression(sql`(data ->> 'auction_id')`)
      .where(sql.ref("source"), "=", "auction")
      .execute();
  },
};

const vault: Migration = {
  async up(db: Kysely<unknown>) {
    await db.schema.alterTable("orders").addColumn("sealed", "text").execute();
    await db.schema
      .createTable("vault_accounts")
      .addColumn("lender", "text", (c) => c.primaryKey())
      .addColumn("b_tokens", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("blnd_paid", sql.raw(AMOUNT), (c) => c.notNull())
      .execute();
    await db.schema
      .createTable("vault_queued")
      .addColumn("queued_event", "text", (c) => c.primaryKey())
      .addColumn("lender", "text", (c) => c.notNull())
      .addColumn("schedule_id", "bigint", (c) => c.notNull())
      .addColumn("slot", "bigint", (c) => c.notNull())
      .addColumn("amount", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("status", "text", (c) => c.notNull())
      .addColumn("auction_id", "bigint")
      .addColumn("order_id", "bigint")
      .execute();
    await db.schema
      .createIndex("vault_queued_open")
      .on("vault_queued")
      .columns(["lender", "schedule_id", "slot"])
      .unique()
      .where(sql.ref("status"), "=", "Queued")
      .execute();
    await db.schema
      .createIndex("vault_queued_slot")
      .on("vault_queued")
      .columns(["status", "schedule_id", "slot"])
      .execute();
    await db.schema
      .createTable("vault_positions")
      .addColumn("auction_id", "bigint", (c) => c.notNull())
      .addColumn("order_id", "bigint", (c) => c.notNull())
      .addColumn("lender", "text", (c) => c.notNull())
      .addColumn("amount", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("bond", sql.raw(AMOUNT), (c) => c.notNull())
      .addColumn("status", "text", (c) => c.notNull())
      .addColumn("cash", sql.raw(AMOUNT))
      .addColumn("claims", sql.raw(AMOUNT))
      .addPrimaryKeyConstraint("vault_positions_pk", ["auction_id", "order_id"])
      .execute();
    await db.schema
      .createTable("vault_claims")
      .addColumn("lender", "text", (c) => c.notNull())
      .addColumn("series_id", "bigint", (c) => c.notNull())
      .addColumn("claims", sql.raw(AMOUNT), (c) => c.notNull())
      .addPrimaryKeyConstraint("vault_claims_pk", ["lender", "series_id"])
      .execute();
    await db.schema
      .createIndex("vault_claims_series")
      .on("vault_claims")
      .columns(["series_id", "lender"])
      .execute();
  },
};

const orderKeys: Migration = {
  async up(db: Kysely<unknown>) {
    await db.schema.alterTable("auctions").dropColumn("next_order_id").execute();
    await db.schema.alterTable("orders").dropConstraint("orders_pk").execute();
    await db.schema
      .alterTable("orders")
      .dropColumn("order_id")
      .addColumn("commitment", "text", (c) => c.notNull())
      .execute();
    await db.schema
      .alterTable("orders")
      .addPrimaryKeyConstraint("orders_pk", ["auction_id", "owner", "commitment"])
      .execute();
    await db.schema
      .alterTable("vault_queued")
      .dropColumn("order_id")
      .addColumn("commitment", "text")
      .execute();
    await db.schema.alterTable("vault_positions").dropConstraint("vault_positions_pk").execute();
    await db.schema
      .alterTable("vault_positions")
      .dropColumn("order_id")
      .addColumn("commitment", "text", (c) => c.notNull())
      .execute();
    await db.schema
      .alterTable("vault_positions")
      .addPrimaryKeyConstraint("vault_positions_pk", ["auction_id", "commitment"])
      .execute();
  },
};

export const migrations: MigrationProvider = {
  async getMigrations() {
    return {
      "2026-12-21-initial": initial,
      "2026-12-22-calendar": calendar,
      "2026-12-22-reads": reads,
      "2026-12-25-vault": vault,
      "2026-12-26-order-keys": orderKeys,
    };
  },
};
