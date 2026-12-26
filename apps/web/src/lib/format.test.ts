import { describe, expect, it } from "vitest";
import { explorerContractUrl, fixedPoint, networkName, shortAddress, utcTime } from "./format";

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

  it("prints a fixed-point integer exactly, cutting extra digits and never rounding up", () => {
    expect(fixedPoint(BigInt("10001181"), 7, 2)).toBe("1.00");
    expect(fixedPoint(BigInt("123456789012"), 7, 2)).toBe("12,345.67");
    expect(fixedPoint(BigInt("-15000000"), 7, 2)).toBe("-1.50");
    expect(fixedPoint(BigInt("99999999"), 7, 0)).toBe("9");
  });

  it("states times in UTC whatever the server's own zone", () => {
    expect(utcTime(1_798_293_600)).toBe("26 Dec 2026, 14:00 UTC");
  });
});
