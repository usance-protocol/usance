import { describe, expect, it } from "vitest";
import { delayText, priceText } from "./describe";

describe("how the status page words chain state", () => {
  it("prints a price to four places from its integer, never rounding up", () => {
    expect(priceText({ value: BigInt("104129999999999"), decimals: 14 })).toBe("1.0412");
    expect(priceText({ value: BigInt(5), decimals: 0 })).toBe("5.0000");
    expect(priceText({ value: BigInt("98765"), decimals: 7 })).toBe("0.0098");
  });

  it("turns a delay in ledgers into rough minutes", () => {
    expect(delayText(120)).toBe("About 10 minutes");
    expect(delayText(34560)).toBe("About 2 days");
  });
});
