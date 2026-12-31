import { afterEach, describe, expect, it, vi } from "vitest";
import { usanceApi } from "../src/api.js";
import { fixture } from "./fixtures.js";

const routes: Record<string, [number, unknown]> = {
  "/v1/status": [200, fixture("status")],
  "/v1/markets": [200, fixture("markets")],
  "/v1/auctions?limit=100": [200, fixture("auctions")],
  "/v1/auctions/30": [200, fixture("auction-30")],
  "/v1/auctions/999": [404, { error: { code: "not_found", message: "no auction" } }],
  "/v1/rates/7?limit=100": [200, fixture("rates-7")],
  "/v1/accounts/GDNDOQ5ZNNHKOSGHAFJCQ7NPHB3UYEDOTWCXR4QBH5EUTPLNMSINPAQQ": [
    200,
    fixture("account"),
  ],
  "/v1/vault/lenders/GDNDOQ5ZNNHKOSGHAFJCQ7NPHB3UYEDOTWCXR4QBH5EUTPLNMSINPAQQ": [
    200,
    fixture("vault-lender"),
  ],
};

const BASE = "https://api.test";
const LENDER = "GDNDOQ5ZNNHKOSGHAFJCQ7NPHB3UYEDOTWCXR4QBH5EUTPLNMSINPAQQ";

function serve(overrides: Record<string, [number, unknown]> = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      const route = { ...routes, ...overrides }[input.slice(BASE.length)];
      if (route === undefined) return new Response("{}", { status: 500 });
      return new Response(JSON.stringify(route[1]), { status: route[0] });
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usanceApi", () => {
  it("parses every recorded reply from Usance's API", async () => {
    serve();
    const api = usanceApi(BASE);
    expect(Object.keys((await api.status()).contracts)).toContain("auction");
    expect(await api.markets()).toHaveLength(13);
    expect((await api.auctions()).length).toBe(36);
    expect((await api.auction(30))?.status).toBe("Cleared");
    expect((await api.rates(7)).map((r) => r.auctionId)).toEqual([30, 23, 19]);
    expect((await api.account(LENDER)).orders).toHaveLength(3);
    expect(await api.vaultLender(LENDER)).not.toBeNull();
  });

  it("answers null for an auction that does not exist", async () => {
    serve();
    expect(await usanceApi(BASE).auction(999)).toBeNull();
  });

  it("refuses an answer that does not match the schema, and any other error", async () => {
    serve({ "/v1/markets": [200, { items: [{ purchase: 1 }] }] });
    await expect(usanceApi(BASE).markets()).rejects.toThrow(/unexpected answer/);
    serve({ "/v1/status": [503, {}] });
    await expect(usanceApi(BASE).status()).rejects.toThrow(/503/);
  });
});
