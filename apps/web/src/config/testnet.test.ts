import { describe, expect, it } from "vitest";
import { isListed, TESTNET } from "./testnet";

describe("which markets the site shows", () => {
  const cetes = TESTNET.collaterals[0].id;

  it("shows every listed collateral at every listed term", () => {
    for (const collateral of TESTNET.collaterals) {
      for (const term of TESTNET.terms) {
        expect(isListed(collateral.id, term)).toBe(true);
      }
    }
  });

  it("leaves out a test market at another term or with another collateral", () => {
    expect(isListed(cetes, 1)).toBe(false);
    expect(isListed("CUNLISTEDCOLLATERAL", 7)).toBe(false);
  });
});
