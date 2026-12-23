import { describe, expect, it } from "vitest";
import { approxDuration, explorerContractUrl, networkName, shortAddress } from "./format";

describe("format", () => {
  it("shortens a contract ID in the middle and keeps short strings whole", () => {
    expect(shortAddress("CBSIH55C74QVX7PF2LFAVSXTEATHKDY2QN42E743NHCIZZ4AZGZHYQHH")).toBe(
      "CBSIH5…YQHH"
    );
    expect(shortAddress("CABC")).toBe("CABC");
  });

  it("names only the two Stellar networks it knows and nothing else", () => {
    expect(networkName("Test SDF Network ; September 2015")).toBe("testnet");
    expect(networkName("Public Global Stellar Network ; September 2015")).toBe("public");
    expect(networkName("Standalone Network ; February 2017")).toBeNull();
  });

  it("links a contract to the explorer of its own network", () => {
    expect(explorerContractUrl("testnet", "CA")).toBe(
      "https://stellar.expert/explorer/testnet/contract/CA"
    );
  });

  it("says a lag in the largest unit that reads naturally", () => {
    expect(approxDuration(70)).toBe("70 seconds");
    expect(approxDuration(600)).toBe("10 minutes");
    expect(approxDuration(60415)).toBe("17 hours");
    expect(approxDuration(5 * 86400)).toBe("5 days");
  });
});
