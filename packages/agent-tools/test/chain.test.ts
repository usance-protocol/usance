import { status as statusSchema } from "@usance/api-schema";
import { describe, expect, it } from "vitest";
import type { Api } from "../src/api.js";
import { loadNetwork } from "../src/chain.js";
import { readSettings } from "../src/settings.js";
import { fixture } from "./fixtures.js";

const status = statusSchema.parse(fixture("status"));

function apiWith(answer: typeof status): Api {
  const unused = () => Promise.reject(new Error("not used"));
  return {
    status: async () => answer,
    markets: unused,
    auctions: unused,
    auction: unused,
    rates: unused,
    account: unused,
    vaultLender: unused,
  };
}

describe("loadNetwork", () => {
  it("takes the network and contracts Usance's API publishes", async () => {
    const network = await loadNetwork(apiWith(status), readSettings({}));
    expect(network.passphrase).toBe("Test SDF Network ; September 2015");
    expect(network.contracts.auction).toBe(status.contracts.auction);
  });

  it("refuses to run when the API names a different contract than the one pinned", async () => {
    const pinned = readSettings({
      USANCE_AUCTION: "CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW",
    });
    await expect(loadNetwork(apiWith(status), pinned)).rejects.toThrow(/not the one you pinned/);
  });

  it("refuses an answer missing a contract or the network", async () => {
    const { auction: _dropped, ...rest } = status.contracts;
    await expect(
      loadNetwork(apiWith({ ...status, contracts: rest }), readSettings({}))
    ).rejects.toThrow(/did not publish the auction/);
    await expect(
      loadNetwork(apiWith({ ...status, network: null }), readSettings({}))
    ).rejects.toThrow(/did not name its network/);
  });
});
