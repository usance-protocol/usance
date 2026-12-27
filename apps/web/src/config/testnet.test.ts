import { Asset } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { TESTNET } from "./testnet";

describe("the Testnet asset list", () => {
  it("names each asset by the code and issuer whose contract the Desk reads", () => {
    expect(new Asset("USDC", TESTNET.usdcIssuer).contractId(TESTNET.networkPassphrase)).toBe(
      TESTNET.usdc
    );
    for (const item of TESTNET.collaterals) {
      expect(new Asset(item.code, item.issuer).contractId(TESTNET.networkPassphrase)).toBe(item.id);
    }
  });
});
