import { afterEach, describe, expect, it, vi } from "vitest";
import { serverEnv } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("serverEnv", () => {
  it("accepts sample data without API or RPC addresses", () => {
    vi.stubEnv("USANCE_DATA", "sample");
    vi.stubEnv("USANCE_SITE_URL", "https://usance.example");
    expect(serverEnv().USANCE_DATA).toBe("sample");
  });

  it("refuses live data without the API and RPC addresses", () => {
    vi.stubEnv("USANCE_DATA", "live");
    vi.stubEnv("USANCE_SITE_URL", "https://usance.example");
    expect(() => serverEnv()).toThrow(/USANCE_API_URL/);
  });

  it("refuses an address that is not http or https", () => {
    vi.stubEnv("USANCE_DATA", "sample");
    vi.stubEnv("USANCE_SITE_URL", "javascript:alert(1)");
    expect(() => serverEnv()).toThrow(/USANCE_SITE_URL/);
  });
});
