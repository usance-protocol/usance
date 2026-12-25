import { describe, expect, it } from "vitest";
import { BLOCKED_COUNTRIES, BLOCKED_UA_REGIONS, isBlocked } from "./regions";

describe("isBlocked", () => {
  it("blocks every country under a comprehensive sanctions programme", () => {
    expect(BLOCKED_COUNTRIES.map((entry) => entry.code)).toEqual([
      "BY",
      "CU",
      "IR",
      "KP",
      "RU",
      "SY",
    ]);
    for (const { code } of BLOCKED_COUNTRIES) {
      expect(isBlocked(code, null)).toBe(true);
      expect(isBlocked(code.toLowerCase(), null)).toBe(true);
    }
  });

  it("blocks the occupied Ukrainian regions by their ISO 3166-2:UA codes and nothing else in Ukraine", () => {
    expect(BLOCKED_UA_REGIONS.map((entry) => entry.code)).toEqual([
      "09",
      "14",
      "23",
      "40",
      "43",
      "65",
    ]);
    for (const { code } of BLOCKED_UA_REGIONS) {
      expect(isBlocked("UA", code)).toBe(true);
    }
    expect(isBlocked("UA", "30")).toBe(false);
    expect(isBlocked("UA", null)).toBe(false);
  });

  it("lets everyone else in, including a request with no location at all", () => {
    for (const country of ["NG", "US", "GB", "MX", "DE", "KR"]) {
      expect(isBlocked(country, null)).toBe(false);
    }
    expect(isBlocked(null, null)).toBe(false);
    expect(isBlocked("", "")).toBe(false);
  });
});
