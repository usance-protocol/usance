import { describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { checkLend, readSettings } from "../src/settings.js";

const AUCTION = "CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73";

describe("readSettings", () => {
  it("defaults to Usance's Testnet API and RPC with no limits", () => {
    const settings = readSettings({});
    expect(settings.apiUrl).toBe("https://148.113.179.65");
    expect(settings.rpcUrl).toBe("https://soroban-testnet.stellar.org");
    expect(settings.policy).toEqual({ minRateTicks: null, maxTermDays: null, maxOrder: null });
    expect(settings.pins).toEqual({});
    expect(settings.agent).toBeNull();
  });

  it("reads the owner's limits and contract pins", () => {
    const settings = readSettings({
      USANCE_MIN_RATE: "4.5",
      USANCE_MAX_TERM_DAYS: "28",
      USANCE_MAX_ORDER: "5000",
      USANCE_AUCTION: AUCTION,
    });
    expect(settings.policy).toEqual({
      minRateTicks: 450,
      maxTermDays: 28,
      maxOrder: BigInt(50_000_000_000),
    });
    expect(settings.pins).toEqual({ auction: AUCTION });
  });

  it("refuses settings it cannot read, instead of running without them", () => {
    expect(() => readSettings({ USANCE_MIN_RATE: "four" })).toThrow(/USANCE_MIN_RATE/);
    expect(() => readSettings({ USANCE_MAX_ORDER: "1.12345678" })).toThrow(/USANCE_MAX_ORDER/);
    expect(() => readSettings({ USANCE_MAX_TERM_DAYS: "0" })).toThrow(/USANCE_MAX_TERM_DAYS/);
    expect(() => readSettings({ USANCE_AUCTION: "G123" })).toThrow(/USANCE_AUCTION/);
    expect(() => readSettings({ USANCE_API_URL: "http://example.com" })).toThrow(/USANCE_API_URL/);
  });
});

describe("agent settings", () => {
  const malformed = "S" + "A".repeat(55);
  const fresh = Keypair.random().secret();
  const account = "CB2C6M5EKN65IDVHDEX3QT55LUKUOFX4ZW45ZK4MFGKIEWG625UQTFYP";

  it("reads the agent's key and account together", () => {
    const agent = readSettings({ USANCE_AGENT_SECRET: fresh, USANCE_AGENT_ACCOUNT: account }).agent;
    expect(agent?.account).toBe(account);
    expect(agent?.keypair.secret()).toBe(fresh);
  });

  it("refuses half an agent setting or a malformed one", () => {
    expect(() => readSettings({ USANCE_AGENT_ACCOUNT: account })).toThrow(/both/);
    expect(() =>
      readSettings({ USANCE_AGENT_SECRET: malformed, USANCE_AGENT_ACCOUNT: account })
    ).toThrow(/USANCE_AGENT_SECRET/);
    expect(() =>
      readSettings({
        USANCE_AGENT_SECRET: fresh,
        USANCE_AGENT_ACCOUNT: "GBBJC3AVDJE4BPCZMROCJYIENQ6NEG5HC22T3GOTKAT377I3BUMKBC3B",
      })
    ).toThrow(/USANCE_AGENT_ACCOUNT/);
  });
});

describe("checkLend", () => {
  const policy = { minRateTicks: 400, maxTermDays: 28, maxOrder: BigInt(1_000_000_000) };

  it("allows an order inside every limit", () => {
    expect(
      checkLend(policy, { rateTicks: 400, termDays: 28, amount: BigInt(1_000_000_000) })
    ).toBeNull();
  });

  it("names the limit an order breaks", () => {
    expect(checkLend(policy, { rateTicks: 399, termDays: 7, amount: BigInt(1) })).toMatch(/4.00%/);
    expect(checkLend(policy, { rateTicks: 500, termDays: 91, amount: BigInt(1) })).toMatch(
      /28 days/
    );
    expect(
      checkLend(policy, { rateTicks: 500, termDays: 7, amount: BigInt(1_000_000_001) })
    ).toMatch(/100 USDC/);
  });

  it("allows anything when no limit is set", () => {
    const open = { minRateTicks: null, maxTermDays: null, maxOrder: null };
    expect(
      checkLend(open, { rateTicks: 0, termDays: 365, amount: BigInt(10) ** BigInt(20) })
    ).toBeNull();
  });
});
