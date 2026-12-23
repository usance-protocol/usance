import { afterEach, describe, expect, it, vi } from "vitest";
import { liveStatus } from "./live";

afterEach(() => vi.unstubAllGlobals());

function answer(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status }))
  );
}

describe("liveStatus", () => {
  it("refuses an API error instead of showing stale figures", async () => {
    answer(503, { error: { code: "unavailable", message: "down" } });
    await expect(liveStatus("http://api.test", "http://rpc.test")).rejects.toThrow(/503/);
  });

  it("refuses an answer that does not match the published schema", async () => {
    answer(200, { network: 7, contracts: "auction", nextLedger: "soon" });
    await expect(liveStatus("http://api.test", "http://rpc.test")).rejects.toThrow();
  });

  it("refuses to read the chain before the indexer has recorded a deployment", async () => {
    answer(200, { network: null, contracts: {}, nextLedger: null });
    await expect(liveStatus("http://api.test", "http://rpc.test")).rejects.toThrow(/no deployment/);
  });

  it("refuses a deployment without an auction contract", async () => {
    answer(200, { network: "Test SDF Network ; September 2015", contracts: {}, nextLedger: 10 });
    await expect(liveStatus("http://api.test", "http://rpc.test")).rejects.toThrow(/no auction/);
  });
});
