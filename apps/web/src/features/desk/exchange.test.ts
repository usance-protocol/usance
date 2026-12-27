import { describe, expect, it } from "vitest";
import { bestAmount, smallestLoanNeed } from "./exchange";

describe("bestAmount", () => {
  it("takes the largest amount any route delivers, in base units", () => {
    expect(
      bestAmount(
        [
          { destination_amount: "0.3672554" },
          { destination_amount: "0.0385949" },
          { destination_amount: "0.3" },
        ],
        7
      )
    ).toBe(BigInt(3672554));
  });

  it("is zero when the exchange has no route at all", () => {
    expect(bestAmount([], 7)).toBe(BigInt(0));
  });
});

describe("smallestLoanNeed", () => {
  it("prices the smallest CETES order at 120 % of what it could owe at the rate cap", () => {
    expect(
      smallestLoanNeed({
        min_order: "100000000",
        rate_cap_ticks: 5000,
        term_days: 7,
        initial_margin_bps: 12000,
      })
    ).toEqual({ loan: BigInt(100_000_000), need: BigInt(121_166_668) });
  });
});
