import { describe, expect, it } from "vitest";
import { parseRate, parseUnits, unitsText } from "../src/amount.js";

describe("amounts typed into the Desk", () => {
  it("turns text into exact base units without floating point", () => {
    expect(parseUnits("100", 7)).toBe(BigInt(1_000_000_000));
    expect(parseUnits("0.1", 7)).toBe(BigInt(1_000_000));
    expect(parseUnits("1,234.5678901", 7)).toBe(BigInt(12_345_678_901));
    expect(parseUnits("12.", 7)).toBe(BigInt(120_000_000));
  });

  it("refuses anything that is not a plain positive amount within the token's decimals", () => {
    for (const bad of ["", "-1", "1e3", "0x10", "1.12345678", "abc", "1.2.3", " . ", "Infinity"]) {
      expect(parseUnits(bad, 7)).toBeNull();
    }
  });

  it("writes base units back without trailing zeros", () => {
    expect(unitsText(BigInt(12_345_678_901), 7)).toBe("1234.5678901");
    expect(unitsText(BigInt(1_000_000_000), 7)).toBe("100");
  });

  it("reads a yearly rate in percent as ticks of 0.01%", () => {
    expect(parseRate("4.5")).toBe(450);
    expect(parseRate("4.25%")).toBe(425);
    expect(parseRate("12")).toBe(1_200);
    for (const bad of ["", "4.255", "-1", "100", "abc"]) {
      expect(parseRate(bad)).toBeNull();
    }
  });
});
