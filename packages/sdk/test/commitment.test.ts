import { Networks } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";

import { commitment, newSalt, type Seal } from "../src/commitment.js";

const AUCTION = "CAJ57UVYAU7UVZPHWYKQFXX4B46KFRBRT37TWUVWAYXRZ7IVZL3OU6RF";
const OTHER_AUCTION = "CDHS2FCRZWTWKUH3BG2ECTDCS5GH6XFCYKDTR3YW6GCVOTSMJK5KEQBP";
const OWNER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const OTHER_OWNER = "CB57MAS6OE7LF3EWXTBLUYGGK6QJYIX3LY5MXNFZ52ZOTAPMLOUXGYWR";
const SEALED = "cfc5252787b7701a38ea1952287ccc6a25498e372c427794f71a522e183ee6b3";

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const seal: Seal = {
  networkPassphrase: Networks.TESTNET,
  auction: AUCTION,
  auctionId: 7,
  owner: OWNER,
  side: "Bid",
  rateTick: 412,
  salt: Uint8Array.from({ length: 32 }, (_, index) => index),
};

describe("commitment", () => {
  it("equals the hash the auction contract computes for the same sealed bid", () => {
    expect(hex(commitment(seal))).toBe(SEALED);
  });

  it("binds every input, so a seal cannot be reused anywhere else", () => {
    const changed: Seal[] = [
      { ...seal, networkPassphrase: Networks.PUBLIC },
      { ...seal, auction: OTHER_AUCTION },
      { ...seal, auctionId: 8 },
      { ...seal, owner: OTHER_OWNER },
      { ...seal, side: "Offer" },
      { ...seal, rateTick: 413 },
      { ...seal, salt: newSalt() },
    ];
    const hashes = new Set(changed.map((other) => hex(commitment(other))));
    expect(hashes.size).toBe(changed.length);
    expect(hashes.has(SEALED)).toBe(false);
  });

  it("refuses a salt that is not 32 bytes and numbers outside a u32", () => {
    expect(() => commitment({ ...seal, salt: new Uint8Array(31) })).toThrow(RangeError);
    expect(() => commitment({ ...seal, auctionId: -1 })).toThrow(RangeError);
    expect(() => commitment({ ...seal, rateTick: 2 ** 32 })).toThrow(RangeError);
    expect(() => commitment({ ...seal, rateTick: 1.5 })).toThrow(RangeError);
    expect(newSalt()).toHaveLength(32);
  });
});
