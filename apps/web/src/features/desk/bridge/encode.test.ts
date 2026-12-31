import { describe, expect, it } from "vitest";
import { CIRCLE, SOURCE_CHAINS, STELLAR_DOMAIN, landsInMarketToken } from "./config";
import { forwarderHookData, maxFeeFor, stellarUnits, toBytes32 } from "./encode";

const RECIPIENT = "GB2Z4S56QGENTQJFIQM7OVSE466YJY3TW7HY3ARZB2P5NZTRFXL2BDTR";

describe("toBytes32", () => {
  it("turns Circle's Testnet forwarder into its 32 raw bytes", () => {
    expect(toBytes32(CIRCLE.forwarder)).toBe(
      "0x3de86ac50b47eaf2840fe23e48179551660fd1072fba6f445d4a6bd7af4ab93e"
    );
  });

  it("refuses anything that is not a contract address", () => {
    expect(() => toBytes32(RECIPIENT)).toThrow();
  });
});

describe("forwarderHookData", () => {
  it("lays out 24 zero bytes, version 0 and the length big-endian, then the strkey text", () => {
    const hex = forwarderHookData(RECIPIENT);
    const bytes = Buffer.from(hex.slice(2), "hex");
    expect(bytes.length).toBe(32 + 56);
    expect(bytes.subarray(0, 28).every((b) => b === 0)).toBe(true);
    expect(bytes.readUInt32BE(28)).toBe(56);
    expect(bytes.subarray(32).toString("utf8")).toBe(RECIPIENT);
  });

  it("refuses a recipient that is not a Stellar address", () => {
    expect(() => forwarderHookData("0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238")).toThrow();
    expect(() => forwarderHookData("")).toThrow();
  });
});

describe("amounts", () => {
  it("scales a 6-decimal CCTP amount to Stellar's 7 decimals", () => {
    expect(stellarUnits(BigInt(1_234_560))).toBe(BigInt(12_345_600));
  });

  it("charges Circle's fee in basis points, never short of it, and nothing at 0", () => {
    expect(maxFeeFor(BigInt(10_000_000), 1.3)).toBe(BigInt(1_300));
    expect(maxFeeFor(BigInt(1), 1.3)).toBe(BigInt(1));
    expect(maxFeeFor(BigInt(10_000_000), 0)).toBe(BigInt(0));
  });
});

describe("landsInMarketToken", () => {
  it("is false on Testnet, where markets use Blend's test USDC", () => {
    expect(landsInMarketToken()).toBe(false);
  });

  it("is true once the markets' USDC is the one CCTP mints", () => {
    expect(landsInMarketToken(CIRCLE.usdc.contract)).toBe(true);
  });
});

describe("SOURCE_CHAINS", () => {
  it("lists each chain and each Circle domain once, all burning through TokenMessengerV2", () => {
    const keys = new Set(SOURCE_CHAINS.map((item) => item.key));
    const domains = new Set(SOURCE_CHAINS.map((item) => item.domain));
    const ids = new Set(SOURCE_CHAINS.map((item) => item.chain.id));
    expect(keys.size).toBe(SOURCE_CHAINS.length);
    expect(domains.size).toBe(SOURCE_CHAINS.length);
    expect(ids.size).toBe(SOURCE_CHAINS.length);
    expect(domains.has(STELLAR_DOMAIN)).toBe(false);
    for (const item of SOURCE_CHAINS) expect(item.usdc).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });
});
