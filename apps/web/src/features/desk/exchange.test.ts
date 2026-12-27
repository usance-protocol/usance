import { describe, expect, it } from "vitest";
import { bestAmount } from "./exchange";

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
