import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { testDatabase, type TestDatabase } from "../../indexer/test/support/database.js";
import { addressOf, indexVault, vaultFile, vaultView } from "../../indexer/test/support/vault.js";
import { buildApp } from "../src/adapters/http.js";
import { PostgresReads } from "../src/adapters/postgres.js";

let database: TestDatabase;
let reads: PostgresReads;
let app: FastifyInstance;

async function get(url: string) {
  const response = await app.inject({ method: "GET", url });
  return { status: response.statusCode, body: response.json() };
}

const lenders = Object.keys(vaultFile.state)
  .filter((key) => key.startsWith("account."))
  .map((key) => key.slice("account.".length));

beforeAll(async () => {
  database = await testDatabase();
  await indexVault(database.url);
  reads = new PostgresReads(database.url);
  app = await buildApp(reads, { origins: [], requestsPerMinute: 10_000, logLevel: "silent" });
});

afterAll(async () => {
  await app?.close();
  await reads?.close();
  await database?.drop();
});

describe("the vault endpoints answer what the vault contract holds", () => {
  it("gives each lender the b-tokens, queued offers, open orders and claims the contract reports", async () => {
    let queuedSeen = 0;
    let claimsSeen = 0;
    for (const key of lenders) {
      const lender = addressOf(key);
      const { status, body } = await get(`/v1/vault/lenders/${lender}`);
      expect(status).toBe(200);
      expect(BigInt(body.bTokens)).toBe(vaultView<{ b_tokens: bigint }>(`account.${key}`).b_tokens);
      for (const queued of body.queued) {
        const chain = vaultView<{ amount: bigint } | null>(
          `queued.${key}.${queued.scheduleId}.${queued.slot}`
        );
        expect(BigInt(queued.amount)).toBe(chain?.amount);
        queuedSeen += 1;
      }
      for (const claim of body.claims) {
        expect(BigInt(claim.claims)).toBe(vaultView<bigint>(`claims.${key}.${claim.seriesId}`));
        claimsSeen += 1;
      }
      for (const position of body.positions) {
        const chain = vaultView<{ lender: string } | null>(
          `position.${position.auctionId}.${position.commitment}`
        );
        expect(chain?.lender).toBe(lender);
      }
    }
    expect(queuedSeen).toBe(2);
    expect(claimsSeen).toBe(1);
  });

  it("lists a slot's queued offers page by page with no gap or repeat", async () => {
    const first = await get("/v1/vault/queued?scheduleId=0&slot=5&limit=1");
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(1);
    expect(first.body.next).not.toBeNull();
    const second = await get(
      `/v1/vault/queued?scheduleId=0&slot=5&limit=1&cursor=${first.body.next}`
    );
    expect(second.body.items).toHaveLength(1);
    expect(second.body.next).toBeNull();
    const lenders = [...first.body.items, ...second.body.items].map(
      (item: { lender: string }) => item.lender
    );
    expect(new Set(lenders).size).toBe(2);
    const empty = await get("/v1/vault/queued?scheduleId=0&slot=0");
    expect(empty.body.items).toEqual([]);
  });

  it("lists only lenders still holding claims in a series, and refuses malformed queries", async () => {
    const seriesKey = Object.keys(vaultFile.state).find(
      (key) => key.startsWith("claims.") && vaultView<bigint>(key) > 0n
    );
    expect(seriesKey).toBeDefined();
    const [, lenderKey, series] = (seriesKey ?? "").split(".");
    const { body } = await get(`/v1/vault/claims?seriesId=${series}`);
    expect(body.items).toEqual([
      {
        lender: addressOf(lenderKey ?? ""),
        seriesId: Number(series),
        claims: String(vaultView<bigint>(seriesKey ?? "")),
      },
    ]);
    expect((await get("/v1/vault/queued?scheduleId=-1&slot=0")).status).toBe(400);
    expect((await get("/v1/vault/queued?scheduleId=0&slot=0&cursor=1;drop")).status).toBe(400);
    expect((await get("/v1/vault/claims?seriesId=0&cursor=not-an-address")).status).toBe(400);
    expect((await get("/v1/vault/lenders/GNOTANADDRESS")).status).toBe(400);
  });
});
