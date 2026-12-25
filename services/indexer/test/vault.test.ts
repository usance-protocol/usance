import { lendVault } from "@usance/sdk";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { decoder } from "../src/adapters/decode.js";
import { fold } from "../src/domain/fold.js";
import { testDatabase, type TestDatabase } from "./support/database.js";
import { network } from "./support/fixture.js";
import { MemoryProjection } from "./support/memory.js";
import {
  VAULT,
  addressOf,
  indexVault,
  vaultEvents as events,
  vaultFile as file,
  vaultView as view,
} from "./support/vault.js";

const decode = decoder(network);
const spec = new lendVault.Client({
  contractId: VAULT,
  networkPassphrase: network.passphrase,
  rpcUrl: network.rpcUrl,
}).spec;

const lenders = Object.keys(file.state)
  .filter((key) => key.startsWith("account."))
  .map((key) => key.slice("account.".length));

async function foldedInMemory() {
  const store = new MemoryProjection();
  for (const event of events) {
    const decoded = decode("lendVault", event);
    if (decoded === undefined) throw new Error(`vault event ${event.id} does not decode`);
    await fold(store, { ...event, decoded });
  }
  return store;
}

function expectMatchesViews(
  account: (lender: string) => { bTokens: bigint } | undefined,
  claims: (lender: string, series: number) => bigint,
  queued: (lender: string, schedule: number, slot: number) => bigint | undefined,
  position: (auction: number, commitment: string) => string | undefined,
  paid: bigint
) {
  for (const key of lenders) {
    const lender = addressOf(key);
    const chain = view<{ b_tokens: bigint }>(`account.${key}`);
    expect(account(lender)?.bTokens ?? 0n).toBe(chain.b_tokens);
  }
  for (const [name] of Object.entries(file.state)) {
    const [kind, ...rest] = name.split(".");
    if (kind === "claims") {
      const [key, series] = rest;
      expect(claims(addressOf(key ?? ""), Number(series))).toBe(view<bigint>(name));
    }
    if (kind === "queued") {
      const [key, schedule, slot] = rest;
      const chain = view<{ amount: bigint } | undefined>(name);
      expect(queued(addressOf(key ?? ""), Number(schedule), Number(slot))).toBe(chain?.amount);
    }
    if (kind === "position") {
      const [auctionId, commitment] = rest;
      const chain = view<{ lender: string } | undefined>(name);
      expect(position(Number(auctionId), commitment ?? "")).toBe(chain?.lender);
    }
  }
  expect(paid).toBe(view<bigint>("emissions.paid"));
}

describe("folding the vault's own events", () => {
  it("decodes every vault event, with no spec gaps", () => {
    expect(spec.events().length).toBeGreaterThanOrEqual(11);
    expect(events.length).toBe(file.events.length);
    for (const event of events) {
      expect(decode("lendVault", event)).toBeDefined();
    }
  });

  it("rebuilds every lender's b-tokens, queued offers, open orders and claims from the events alone", async () => {
    const store = await foldedInMemory();
    expectMatchesViews(
      (lender) => store.vaultAccounts.get(lender),
      (lender, series) => store.vaultClaims.get(`${lender}/${series}`)?.claims ?? 0n,
      (lender, schedule, slot) =>
        [...store.queued.values()].find(
          (row) =>
            row.lender === lender &&
            row.scheduleId === schedule &&
            row.slot === slot &&
            row.status === "Queued"
        )?.amount,
      (auction, commitment) => {
        const row = store.vaultPositions.get(`${auction}/${commitment}`);
        return row?.status === "Open" ? row.lender : undefined;
      },
      [...store.vaultAccounts.values()].reduce((sum, row) => sum + row.blndPaid, 0n)
    );
  });

  it("refuses an event the projection cannot explain", async () => {
    const store = new MemoryProjection();
    const committed = events.find(
      (event) => decode("lendVault", event)?.event.name === "OfferCommitted"
    );
    if (committed === undefined) throw new Error("the fixture commits an offer");
    const decoded = decode("lendVault", committed);
    if (decoded === undefined) throw new Error("it decodes");
    await expect(fold(store, { ...committed, decoded })).rejects.toThrow(/queued offer/);
  });
});

describe("the indexer on a real Postgres, for the vault", () => {
  let database: TestDatabase;
  let client: pg.Client;

  beforeAll(async () => {
    database = await testDatabase();
    await indexVault(database.url);
    client = new pg.Client({ connectionString: database.url });
    await client.connect();
  });

  afterAll(async () => {
    await client?.end();
    await database?.drop();
  });

  it("holds the same vault tables the contract's views describe", async () => {
    const rows = async (query: string) =>
      (await client.query(query)).rows as Record<string, string>[];
    const accounts = await rows("select lender, b_tokens, blnd_paid from vault_accounts");
    const claims = await rows("select lender, series_id, claims from vault_claims");
    const queued = await rows(
      "select lender, schedule_id, slot, amount from vault_queued where status = 'Queued'"
    );
    const positions = await rows(
      "select auction_id, commitment, lender from vault_positions where status = 'Open'"
    );
    expectMatchesViews(
      (lender) => {
        const row = accounts.find((account) => account.lender === lender);
        return row && { bTokens: BigInt(row.b_tokens ?? "0") };
      },
      (lender, series) =>
        BigInt(
          claims.find((row) => row.lender === lender && Number(row.series_id) === series)?.claims ??
            "0"
        ),
      (lender, schedule, slot) => {
        const row = queued.find(
          (entry) =>
            entry.lender === lender &&
            Number(entry.schedule_id) === schedule &&
            Number(entry.slot) === slot
        );
        return row && BigInt(row.amount ?? "0");
      },
      (auction, commitment) =>
        positions.find((row) => Number(row.auction_id) === auction && row.commitment === commitment)
          ?.lender,
      accounts.reduce((sum, row) => sum + BigInt(row.blnd_paid ?? "0"), 0n)
    );
  });
});
