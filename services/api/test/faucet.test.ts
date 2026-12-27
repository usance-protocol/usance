import type { FastifyInstance } from "fastify";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { testDatabase, type TestDatabase } from "../../indexer/test/support/database.js";
import { buildApp } from "../src/adapters/http.js";
import { PostgresGrants } from "../src/adapters/postgres-grants.js";
import { FaucetService } from "../src/faucet/service.js";
import type { Faucet, FaucetAsset, FaucetChain, GrantStore, Holding } from "../src/ports/faucet.js";
import type { Reads } from "../src/ports/reads.js";

const ADDRESS = "GB2Z4S56QGENTQJFIQM7OVSE466YJY3TW7HY3ARZB2P5NZTRFXL2BDTR";
const OTHER = "GCVX7RKLYYMHF22ZR5AYZ5L5VORV4Z7YJFMNH474Y2MFQAGWXJLMMLEN";
const ORIGIN = "https://usance-p.vercel.app";
const ASSETS: FaucetAsset[] = [
  { code: "tUSDY", issuer: "GBOZ4IV3MH22HBRTFLK4WHSYNNKEXSWXNRZDS5FMF7VU2NP3HTLBRJOH" },
  { code: "tBENJI", issuer: "GA4YCJ5DXQX67NCUY4UYCHUHC267CVUVCWYH7MUEK2NGSKTIREZU66SN" },
  { code: "tUSDM1", issuer: "GDBQGDRVAGAJJNRNWK5EL7HHTCPJZW3YCPC46CEP2I6AHI5456WFU4BK" },
];
const POLICY = { amount: BigInt(1_000), decimals: 7, windowSeconds: 86_400 };

class FakeChain implements FaucetChain {
  accounts = new Map<string, Holding[]>();
  payments: { address: string; approve: string[]; amount: bigint }[] = [];
  failNext = false;

  holder(address: string, untrusted: string[] = [], approved = false) {
    this.accounts.set(
      address,
      ASSETS.map((asset) => ({
        asset,
        trusted: !untrusted.includes(asset.code),
        authorized: asset.code !== "tBENJI" || approved,
        approvalRequired: asset.code === "tBENJI",
      }))
    );
  }

  async holdings(address: string) {
    return this.accounts.get(address) ?? null;
  }

  async pay(address: string, approve: readonly FaucetAsset[], amount: bigint) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("tx_bad_seq");
    }
    this.payments.push({ address, approve: approve.map((asset) => asset.code), amount });
    return `hash-${this.payments.length}`;
  }
}

class MemoryGrants implements GrantStore {
  rows: { id: number; address: string; ip: string; at: number }[] = [];
  now = 1_000_000;
  next = 1;

  async reserve(address: string, ip: string, windowSeconds: number) {
    const recent = this.rows.some(
      (row) => (row.address === address || row.ip === ip) && row.at > this.now - windowSeconds
    );
    if (recent) return null;
    const id = this.next++;
    this.rows.push({ id, address, ip, at: this.now });
    return id;
  }

  async confirm() {}

  async release(id: number) {
    this.rows = this.rows.filter((row) => row.id !== id);
  }
}

describe("the faucet's rules", () => {
  it("sends 1,000 of each asset and approves only the holdings that need approval", async () => {
    const chain = new FakeChain();
    chain.holder(ADDRESS);
    const result = await new FaucetService(chain, new MemoryGrants(), POLICY).grant(
      ADDRESS,
      "1.1.1.1"
    );
    expect(result).toEqual({
      kind: "granted",
      hash: "hash-1",
      assets: ASSETS.map((asset) => ({ code: asset.code, amount: "10000000000" })),
    });
    expect(chain.payments).toEqual([
      { address: ADDRESS, approve: ["tBENJI"], amount: BigInt(10_000_000_000) },
    ]);
  });

  it("does not ask to approve a holding the issuer already approved", async () => {
    const chain = new FakeChain();
    chain.holder(ADDRESS, [], true);
    await new FaucetService(chain, new MemoryGrants(), POLICY).grant(ADDRESS, "1.1.1.1");
    expect(chain.payments[0]?.approve).toEqual([]);
  });

  it("refuses an account that does not exist, and one missing a trustline, before reserving", async () => {
    const chain = new FakeChain();
    const grants = new MemoryGrants();
    const faucet = new FaucetService(chain, grants, POLICY);
    expect(await faucet.grant(ADDRESS, "1.1.1.1")).toMatchObject({
      status: 409,
      code: "no_account",
    });
    chain.holder(ADDRESS, ["tBENJI", "tUSDM1"]);
    expect(await faucet.grant(ADDRESS, "1.1.1.1")).toEqual({
      kind: "refused",
      status: 409,
      code: "missing_trustlines",
      message: "add tBENJI, tUSDM1 to the wallet first",
    });
    expect(grants.rows).toEqual([]);
    expect(chain.payments).toEqual([]);
  });

  it("grants once a day per address and per network, then again after the window", async () => {
    const chain = new FakeChain();
    chain.holder(ADDRESS);
    chain.holder(OTHER);
    const grants = new MemoryGrants();
    const faucet = new FaucetService(chain, grants, POLICY);
    expect((await faucet.grant(ADDRESS, "1.1.1.1")).kind).toBe("granted");
    expect(await faucet.grant(ADDRESS, "2.2.2.2")).toMatchObject({ status: 429 });
    expect(await faucet.grant(OTHER, "1.1.1.1")).toMatchObject({ status: 429 });
    grants.now += 86_401;
    expect((await faucet.grant(ADDRESS, "1.1.1.1")).kind).toBe("granted");
  });

  it("frees the reservation when Testnet refuses, so the tester can try again", async () => {
    const chain = new FakeChain();
    chain.holder(ADDRESS);
    const grants = new MemoryGrants();
    const faucet = new FaucetService(chain, grants, POLICY);
    chain.failNext = true;
    await expect(faucet.grant(ADDRESS, "1.1.1.1")).rejects.toThrow("tx_bad_seq");
    expect(grants.rows).toEqual([]);
    expect((await faucet.grant(ADDRESS, "1.1.1.1")).kind).toBe("granted");
  });
});

const NO_READS = new Proxy(
  {},
  {
    get: () => async () => {
      throw new Error("not used");
    },
  }
) as Reads;

describe("POST /v1/faucet", () => {
  async function app(faucet: Faucet | null, trustProxy = false): Promise<FastifyInstance> {
    return buildApp(NO_READS, {
      origins: [ORIGIN],
      requestsPerMinute: 1_000,
      logLevel: "silent",
      trustProxy,
      faucet,
    });
  }

  it("answers 503 with a plain reason where the faucet is not running", async () => {
    const server = await app(null);
    const response = await server.inject({
      method: "POST",
      url: "/v1/faucet",
      payload: { address: ADDRESS },
    });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      error: { code: "faucet_off", message: "the faucet is not running here" },
    });
    await server.close();
  });

  it("refuses anything but a Stellar account address", async () => {
    const server = await app({ grant: async () => ({ kind: "granted", hash: "x", assets: [] }) });
    for (const address of [
      "",
      "GABC",
      "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU",
    ]) {
      const response = await server.inject({
        method: "POST",
        url: "/v1/faucet",
        payload: { address },
      });
      expect(response.statusCode).toBe(400);
    }
    await server.close();
  });

  it("passes the visitor's address through the proxy to the per-network limit", async () => {
    const seen: string[] = [];
    const faucet: Faucet = {
      grant: async (_address, ip) => {
        seen.push(ip);
        return { kind: "granted", hash: "abc", assets: [{ code: "tUSDY", amount: "1" }] };
      },
    };
    const server = await app(faucet, true);
    const response = await server.inject({
      method: "POST",
      url: "/v1/faucet",
      payload: { address: ADDRESS },
      headers: { origin: ORIGIN, "x-forwarded-for": "203.0.113.7" },
      remoteAddress: "172.18.0.1",
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(seen).toEqual(["203.0.113.7"]);
    await server.close();
  });

  it("hides a chain failure behind a plain 502", async () => {
    const server = await app({
      grant: async () => {
        throw new Error("secret=SB... at horizon");
      },
    });
    const response = await server.inject({
      method: "POST",
      url: "/v1/faucet",
      payload: { address: ADDRESS },
    });
    expect(response.statusCode).toBe(502);
    expect(JSON.stringify(response.json())).not.toContain("secret");
    await server.close();
  });
});

describe("the grant store on Postgres", () => {
  let database: TestDatabase;
  let grants: PostgresGrants;

  beforeAll(async () => {
    database = await testDatabase();
    const client = new pg.Client({ connectionString: database.url });
    await client.connect();
    await client.query("create schema faucet");
    await client.end();
    grants = new PostgresGrants(database.url);
    await grants.migrate();
  }, 60_000);

  afterAll(async () => {
    await grants.close();
    await database.drop();
  });

  it("lets only one of many simultaneous requests from one address through", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, at) => grants.reserve(ADDRESS, `10.0.0.${at}`, 86_400))
    );
    expect(results.filter((id) => id !== null)).toHaveLength(1);
  });

  it("frees a released reservation", async () => {
    const id = await grants.reserve(OTHER, "10.9.9.9", 86_400);
    expect(id).not.toBeNull();
    await grants.release(id ?? 0);
    expect(await grants.reserve(OTHER, "10.9.9.9", 86_400)).not.toBeNull();
  });
});
