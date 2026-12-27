import { scValToNative, xdr } from "@stellar/stellar-sdk";
import type { auction, locker } from "@usance/sdk";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { testDatabase, type TestDatabase } from "../../indexer/test/support/database.js";
import { network, returned, state } from "../../indexer/test/support/fixture.js";
import { foldLifecycle } from "../../indexer/test/support/lifecycle.js";
import { buildApp } from "../src/adapters/http.js";
import { PostgresReads } from "../src/adapters/postgres.js";
import type { Reads } from "../src/ports/reads.js";

const ORIGIN = "https://app.usance.example";

class Broken implements Reads {
  async #fail(): Promise<never> {
    throw new Error("password=hunter2 at db.internal:5432");
  }
  auctions() {
    return this.#fail();
  }
  auction() {
    return this.#fail();
  }
  rates() {
    return this.#fail();
  }
  account() {
    return this.#fail();
  }
  series() {
    return this.#fail();
  }
  sales() {
    return this.#fail();
  }
  calendars() {
    return this.#fail();
  }
  markets() {
    return this.#fail();
  }
  status() {
    return this.#fail();
  }
  vaultQueued() {
    return this.#fail();
  }
  vaultClaims() {
    return this.#fail();
  }
  vaultLender() {
    return this.#fail();
  }
  async alive() {
    return false;
  }
}
let database: TestDatabase;
let reads: PostgresReads;
let app: FastifyInstance;

async function get(url: string, headers: Record<string, string> = {}) {
  const response = await app.inject({ method: "GET", url, headers });
  return { status: response.statusCode, body: response.json(), headers: response.headers };
}

function entries(prefix: string) {
  const found = Object.entries(state).filter(
    ([key, hex]) => key.startsWith(`${prefix}.`) && hex !== "missing"
  );
  expect(found.length, `the recorded run has ${prefix} values to compare`).toBeGreaterThan(0);
  return found;
}

function closedKeys(prefix: string) {
  return Object.entries(state).filter(
    ([key, hex]) => key.startsWith(`${prefix}.`) && hex === "missing"
  );
}

beforeAll(async () => {
  database = await testDatabase();
  await foldLifecycle(database.url);
  reads = new PostgresReads(database.url);
  app = await buildApp(reads, { origins: [ORIGIN], requestsPerMinute: 10_000, logLevel: "silent" });
}, 60_000);

afterAll(async () => {
  await app.close();
  await reads.close();
  await database.drop();
});

describe("answers match what the contracts did", () => {
  it("lists every auction with its status and result, page by page without gaps or repeats", async () => {
    const seen: number[] = [];
    let cursor: string | null = null;
    do {
      const url: string = `/v1/auctions?limit=2${cursor === null ? "" : `&cursor=${cursor}`}`;
      const { status, body } = await get(url);
      expect(status).toBe(200);
      seen.push(...body.items.map((item: { id: number }) => item.id));
      cursor = body.next;
    } while (cursor !== null);
    expect(seen).toEqual([...seen].sort((a, b) => b - a));
    expect(new Set(seen).size).toBe(seen.length);
    for (const [key, hex] of entries("auction")) {
      expect(seen).toContain(Number(key.split(".")[1]));
      const chain = returned<auction.Auction>("auction", "auction", hex);
      const { body } = await get(`/v1/auctions/${key.split(".")[1]}`);
      expect(body.status).toBe(chain.status.tag);
      expect(body.config.commit_start).toBe(chain.config.commit_start.toString());
      expect(body.config.min_funding).toBe(chain.config.min_funding.toString());
      expect(body.transactions.map((t: { event: string }) => t.event)).toContain("AuctionCreated");
    }
    for (const [key, hex] of entries("result")) {
      const chain = returned<auction.ClearingResult>("auction", "result", hex);
      const { body } = await get(`/v1/auctions/${key.split(".")[1]}`);
      expect([body.rateTick, body.matched]).toEqual([chain.rate_tick, chain.matched.toString()]);
    }
  });

  it("filters auctions by status", async () => {
    const cleared = await get("/v1/auctions?status=Cleared&limit=100");
    const all = await get("/v1/auctions?limit=100");
    const expected = all.body.items.filter((item: { status: string }) => item.status === "Cleared");
    expect(expected.length).toBeGreaterThan(0);
    expect(cleared.body.items).toEqual(expected);
  });

  it("gives each order as the contract holds it", async () => {
    for (const [key, hex] of entries("order")) {
      const [, auctionId, owner, commitment] = key.split(".");
      const chain = returned<auction.Order>("auction", "order", hex);
      const { body } = await get(`/v1/auctions/${auctionId}`);
      const ownerAddress = scValToNative(xdr.ScVal.fromXDR(owner ?? "", "hex")) as string;
      const found = body.orders.find(
        (o: { owner: string; commitment: string }) =>
          o.owner === ownerAddress && o.commitment === commitment
      );
      expect(found.commitment).toBe(Buffer.from(chain.commitment).toString("hex"));
      expect(found.status).toBe(chain.status.tag);
      expect(found.amount).toBe(chain.amount.toString());
      expect(found.owner).toBe(chain.owner);
    }
  });

  it("charts the recorded rate of each cleared auction", async () => {
    const recorded = returned<{ auction_id: number; rate_tick: number }>(
      "rateFeed",
      "last_auction",
      state["feed.last_auction.28"] ?? ""
    );
    const { body } = await get("/v1/rates/28");
    const last = body.items.find(
      (item: { auctionId: number }) => item.auctionId === recorded.auction_id
    );
    expect(last.rateTick).toBe(recorded.rate_tick);
  });

  it("shows each borrower's loans and each series with its sales", async () => {
    for (const [key] of closedKeys("obligation")) {
      const [, seriesId, ownerHex] = key.split(".");
      const owner = scValToNative(xdr.ScVal.fromXDR(ownerHex ?? "", "hex")) as string;
      const { status, body } = await get(`/v1/accounts/${owner}`);
      expect(status).toBe(200);
      const open = body.obligations.filter(
        (o: { seriesId: number; status: string }) =>
          o.seriesId === Number(seriesId) && o.status === "Open"
      );
      expect(open, `${owner} has no open loan in series ${seriesId}`).toEqual([]);
    }
    const borrowers = new Set<string>();
    for (const [key, hex] of entries("order")) {
      const chain = returned<auction.Order>("auction", "order", hex);
      const filled = state[`filled.${key.split(".").slice(1).join(".")}`];
      const fill =
        filled === undefined || filled === "missing"
          ? 0n
          : returned<bigint>("auction", "filled", filled);
      if (chain.side.tag === "Bid" && chain.status.tag === "Settled" && fill > 0n) {
        borrowers.add(`${chain.owner}:${key.split(".")[1]}`);
      }
    }
    expect(borrowers.size).toBeGreaterThan(0);
    for (const pair of borrowers) {
      const [owner, seriesId] = pair.split(":");
      const { body } = await get(`/v1/accounts/${owner}`);
      const loan = body.obligations.find(
        (o: { seriesId: number }) => o.seriesId === Number(seriesId)
      );
      expect(["Repaid", "Liquidated"]).toContain(loan?.status);
    }
    for (const [key, hex] of entries("series")) {
      const chain = returned<locker.Series>("locker", "series", hex);
      const { body } = await get(`/v1/series/${key.split(".")[1]}`);
      expect([body.claimToken, body.debt, body.openSales]).toEqual([
        chain.claim_token,
        chain.debt.toString(),
        chain.open_sales,
      ]);
    }
    const open = await get("/v1/sales?open=true");
    for (const [key] of entries("sale")) {
      const [, seriesId, saleId] = key.split(".");
      const listed = open.body.items.some(
        (s: { seriesId: number; saleId: number }) =>
          s.seriesId === Number(seriesId) && s.saleId === Number(saleId)
      );
      expect(listed).toBe(true);
    }
  });

  it("lists each calendar, its opened slots and the market's live terms", async () => {
    const { body } = await get("/v1/calendars");
    for (const [key, hex] of entries("schedule")) {
      const chain = returned<auction.Calendar>("auction", "schedule", hex);
      const found = body.items.find(
        (c: { scheduleId: number }) => c.scheduleId === Number(key.split(".")[1])
      );
      expect(found.ended).toBe(chain.ended);
      expect(found.schedule.slots).toBe(chain.schedule.slots);
    }
    for (const [key, hex] of entries("opened")) {
      const [, scheduleId, slot] = key.split(".");
      const found = body.items.find(
        (c: { scheduleId: number }) => c.scheduleId === Number(scheduleId)
      );
      expect(found.opened).toContainEqual({
        slot: Number(slot),
        auctionId: returned<number>("auction", "opened", hex),
      });
    }
    const markets = await get("/v1/markets");
    const chain = returned<auction.Market>("auction", "market", state["market.0"] ?? "");
    expect(markets.body.items[0].paused).toBe(chain.paused);
    expect(markets.body.items[0].terms.bond_bps).toBe(chain.terms.bond_bps);
  });

  it("reports which network and deployment it serves", async () => {
    const { body } = await get("/v1/status");
    expect(body.network).toBe(network.passphrase);
    expect(body.nextLedger).toBeGreaterThan(0);
  });
});

describe("refusals and attacks", () => {
  it("refuses malformed and hostile parameters without running them", async () => {
    for (const url of [
      "/v1/auctions/1;drop%20table%20auctions",
      "/v1/auctions/-1",
      "/v1/auctions?limit=101",
      "/v1/auctions?cursor=1%20or%201=1",
      "/v1/auctions?status=Hacked",
      "/v1/accounts/GABC",
      "/v1/accounts/'%20or%20''='",
      "/v1/sales?open=maybe",
    ]) {
      const { status, body } = await get(url);
      expect(status, url).toBe(400);
      expect(body).toEqual({
        error: {
          code: "invalid_request",
          message: "the request does not match the published schema",
        },
      });
    }
    expect((await get("/v1/auctions")).body.items.length).toBeGreaterThan(0);
    expect((await get("/v1/auctions/99999")).status).toBe(404);
    expect((await get("/v1/nothing")).status).toBe(404);
  });

  it("cannot write, and a slow query is cut off", async () => {
    await expect(
      reads.database.insertInto("meta").values({ key: "attacker", value: "x" }).execute()
    ).rejects.toThrow(/read-only transaction/);
    const { sql } = await import("kysely");
    await expect(sql`select pg_sleep(3)`.execute(reads.database)).rejects.toThrow(
      /statement timeout/
    );
  });

  it("answers CORS only for the configured origin", async () => {
    const allowed = await get("/v1/status", { origin: ORIGIN });
    expect(allowed.headers["access-control-allow-origin"]).toBe(ORIGIN);
    const other = await get("/v1/status", { origin: "https://evil.example" });
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("limits requests per address", async () => {
    const limited = await buildApp(reads, {
      origins: [],
      requestsPerMinute: 2,
      logLevel: "silent",
    });
    const codes: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      codes.push((await limited.inject({ method: "GET", url: "/v1/status" })).statusCode);
    }
    const last = await limited.inject({ method: "GET", url: "/v1/status" });
    expect(codes).toEqual([200, 200, 429]);
    expect(last.json()).toEqual({
      error: { code: "rate_limited", message: "too many requests; try again shortly" },
    });
    await limited.close();
  });

  it("hides the cause of a failure from the caller", async () => {
    const broken = new Broken();
    const failing = await buildApp(broken, {
      origins: [],
      requestsPerMinute: 100,
      logLevel: "silent",
    });
    const response = await failing.inject({ method: "GET", url: "/v1/status" });
    expect(response.statusCode).toBe(500);
    expect(response.body).not.toMatch(/hunter2|db\.internal|stack|at /);
    expect((await failing.inject({ method: "GET", url: "/health" })).statusCode).toBe(503);
    await failing.close();
  });

  it("publishes every route in its OpenAPI document and nothing else", async () => {
    const { body } = await get("/openapi.json");
    expect(Object.keys(body.paths).sort()).toEqual([
      "/v1/accounts/{address}",
      "/v1/auctions",
      "/v1/auctions/{id}",
      "/v1/calendars",
      "/v1/faucet",
      "/v1/markets",
      "/v1/rates/{termDays}",
      "/v1/sales",
      "/v1/series/{id}",
      "/v1/status",
      "/v1/vault/claims",
      "/v1/vault/lenders/{address}",
      "/v1/vault/queued",
    ]);
  });
});
