import { afterEach, describe, expect, it, vi } from "vitest";
import { serverEnv } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("serverEnv", () => {
  it("reads Stellar's public Testnet RPC when none is set", () => {
    vi.stubEnv("USANCE_SITE_URL", "https://usance.example");
    vi.stubEnv("USANCE_RPC_URL", undefined);
    expect(serverEnv().USANCE_RPC_URL).toBe("https://soroban-testnet.stellar.org");
  });

  it("refuses an address that is not http or https", () => {
    vi.stubEnv("USANCE_SITE_URL", "javascript:alert(1)");
    expect(() => serverEnv()).toThrow(/USANCE_SITE_URL/);
    vi.stubEnv("USANCE_SITE_URL", "https://usance.example");
    vi.stubEnv("USANCE_RPC_URL", "file:///etc/passwd");
    expect(() => serverEnv()).toThrow(/USANCE_RPC_URL/);
  });
});
